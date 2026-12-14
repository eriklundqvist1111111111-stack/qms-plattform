import { expect, test } from "@playwright/test";
import { openDemo } from "./helpers";

const bg = (selector: string) => `getComputedStyle(document.querySelector(${JSON.stringify(selector)})).backgroundColor`;

test("företagets egna färger: samma layout, andra färger", async ({ page }) => {
  await openDemo(page);
  await page.goto("/settings");
  const look = page.getByRole("region", { name: "Utseende" });
  // Standarden: grafit i menyn och lime på det valda menyvalet.
  expect(await page.evaluate(bg("aside"))).toBe("rgb(18, 19, 22)");
  expect(await page.evaluate(bg('aside a[aria-current="page"]'))).toBe("rgb(200, 240, 49)");
  await expect(look.getByRole("button", { name: "Grafit och lime (standard)" })).toHaveAttribute("aria-pressed", "true");

  try {
    // Ett färdigt förslag: förhandsvisningen ändras direkt, sidan först när det sparas.
    await look.getByRole("button", { name: "Petrol och orange" }).click();
    await expect(look.getByTestId("theme-preview")).toHaveAttribute("style", /--color-nav:\s*#02686b/);
    expect(await page.evaluate(bg("aside"))).toBe("rgb(18, 19, 22)");
    await look.getByRole("button", { name: "Spara färgerna" }).click();
    await expect(look.getByRole("status")).toHaveText("Sparat.");
    await expect(page.locator("html")).toHaveAttribute("style", /--color-brand:\s*#fbb045/);
    expect(await page.evaluate(bg("aside"))).toBe("rgb(2, 104, 107)");
    expect(await page.evaluate(bg('aside a[aria-current="page"]'))).toBe("rgb(251, 176, 69)");
    // Färgerna följer med till alla sidor, och statusfärgerna är desamma som förut.
    await page.goto("/overview");
    expect(await page.evaluate(bg("aside"))).toBe("rgb(2, 104, 107)");
    const urgent = page.getByRole("region", { name: "Gör det här först" }).getByText("Brådskar");
    expect(await urgent.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(253, 225, 220)");

    // Egna färger: två som är för lika går inte att spara.
    await page.goto("/settings");
    await look.getByLabel("Huvudfärg").last().fill("#2e7d5b");
    await look.getByLabel("Menyns färg").last().fill("#1d5640");
    await expect(look.locator("p[role=alert]")).toHaveText("Färgerna är för lika: det valda menyvalet syns inte mot menyn.");
    await expect(look.getByRole("button", { name: "Spara färgerna" })).toBeDisabled();
    // En ljus meny fungerar också: texten i menyn blir mörk av sig själv.
    await look.getByLabel("Menyns färg").last().fill("#e3f2ea");
    await expect(look.locator("p[role=alert]")).toHaveCount(0);
    await look.getByRole("button", { name: "Spara färgerna" }).click();
    await expect(look.getByRole("status")).toHaveText("Sparat.");
    expect(await page.evaluate(bg("aside"))).toBe("rgb(227, 242, 234)");
    expect(await page.evaluate(`getComputedStyle(document.querySelector("aside")).color`)).toBe("rgb(18, 19, 22)");

    // Ändringen står i loggen.
    await page.goto("/log");
    const entry = page.getByRole("main").getByRole("listitem").filter({ hasText: "Ändrade företagets inställningar" }).first();
    await expect(entry).toContainText("Huvudfärg");
    await expect(entry).toContainText("#2e7d5b");
  } finally {
    // Tillbaka till standarden, så att de andra testerna börjar likadant.
    await page.goto("/settings");
    await look.getByRole("button", { name: "Grafit och lime (standard)" }).click();
    await look.getByRole("button", { name: "Spara färgerna" }).click();
    await expect(page.locator("html")).not.toHaveAttribute("style", /--color-brand/);
  }
  expect(await page.evaluate(bg("aside"))).toBe("rgb(18, 19, 22)");
});

test("bara den ansvariga ändrar färgerna", async ({ page }) => {
  await openDemo(page, "staff");
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Utseende" })).toHaveCount(0);
});
