import { deflateSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { openDemo } from "./helpers";

/** En liten, riktig PNG-bild: en enfärgad kvadrat. */
function png(size: number, [r, g, b]: [number, number, number]): Buffer {
  const table = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const byte of buf) c = table[(c ^ byte) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const out = Buffer.alloc(8 + data.length + 4);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), 8 + data.length);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(size * 3, 0).map((_, i) => [r, g, b][i % 3]!)]);
  const pixels = Buffer.concat(Array.from({ length: size }, () => row));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", deflateSync(pixels)), chunk("IEND", Buffer.alloc(0))]);
}

test("företagets logotyp: ladda upp, se den i menyn och ta bort den", async ({ page }) => {
  await openDemo(page);
  await page.goto("/settings");
  const look = page.getByRole("region", { name: "Utseende" });
  await expect(look).toContainText("Ingen logotyp än.");
  await expect(page.locator("aside").getByRole("img", { name: "Lindqvist Mekaniska" })).toHaveCount(0);

  // Något som inte är en bild stoppas, även om det kallas för en.
  await look.getByLabel("Välj en bild").setInputFiles({ name: "logga.png", mimeType: "image/png", buffer: Buffer.from("det här är ingen bild") });
  await look.getByRole("button", { name: "Ladda upp logotypen" }).click();
  await expect(look.locator("p[role=alert]")).toHaveText("Bilden går inte att läsa.");
  await look.getByLabel("Välj en bild").setInputFiles({ name: "logga.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>') });
  await look.getByRole("button", { name: "Ladda upp logotypen" }).click();
  await expect(look.locator("p[role=alert]")).toHaveText("Bilden ska vara en PNG, JPG eller WebP.");

  // En stor bild förminskas i webbläsaren innan den sparas.
  await look.getByLabel("Välj en bild").setInputFiles({ name: "logga.png", mimeType: "image/png", buffer: png(1200, [6, 119, 123]) });
  await look.getByRole("button", { name: "Ladda upp logotypen" }).click();
  try {
    await expect(look.getByRole("status")).toHaveText("Sparat.");
    const shown = page.locator("aside").getByRole("img", { name: "Lindqvist Mekaniska" });
    await expect(shown).toBeVisible();
    const src = await shown.getAttribute("src");
    expect(src).toMatch(/^\/logo\?v=\d+$/);
    const image = await page.request.get(src!);
    expect(image.headers()["content-type"]).toBe("image/png");
    const data = await image.body();
    expect(data.subarray(1, 4).toString("ascii")).toBe("PNG");
    // Bredden står i bildens huvud: 1200 har blivit 512.
    expect(data.readUInt32BE(16)).toBe(512);
    await expect(look.getByRole("img", { name: "Er logotyp: Lindqvist Mekaniska" })).toBeVisible();
    // Logotypen följer med till alla sidor, och bytet står i ändringsloggen (men inte själva bilden).
    await page.goto("/overview");
    await expect(page.locator("aside").getByRole("img", { name: "Lindqvist Mekaniska" })).toBeVisible();
    await page.goto("/log");
    await expect(page.getByRole("main").getByRole("listitem").first()).toContainText("Logotypen byttes");
  } finally {
    await page.goto("/settings");
    const remove = page.getByRole("button", { name: "Ta bort logotypen" });
    if (await remove.count()) await remove.click();
    await expect(page.getByRole("region", { name: "Utseende" })).toContainText("Ingen logotyp än.");
  }
  await expect(page.locator("aside").getByRole("img", { name: "Lindqvist Mekaniska" })).toHaveCount(0);
});

test("logotypen: bara den ansvariga byter den, och den visas bara för inloggade i företaget", async ({ page, browser }) => {
  await openDemo(page, "staff");
  await page.goto("/settings");
  await expect(page.getByText("Ladda upp logotypen")).toHaveCount(0);
  const outside = await browser.newContext();
  expect((await outside.request.get("/logo")).status()).toBe(404);
  await outside.close();
});
