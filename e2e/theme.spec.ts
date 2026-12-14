import { expect, test } from "@playwright/test";
import { openDemo } from "./helpers";

const css = (selector: string, prop: string) => `getComputedStyle(document.querySelector(${JSON.stringify(selector)}))[${JSON.stringify(prop)}]`;
const ACTIVE = 'aside a[aria-current="page"]';

test("företagets eget utseende: samma layout, andra färger och typsnitt", async ({ page }) => {
  await openDemo(page);
  await page.goto("/settings");
  const look = page.getByRole("region", { name: "Utseende" });
  // Standarden: toningen från magenta via lila till blågrönt, och typsnittet Space Grotesk.
  expect(await page.evaluate(css(ACTIVE, "backgroundImage"))).toContain("rgb(107, 63, 212)");
  expect(await page.evaluate(css(ACTIVE, "color"))).toBe("rgb(255, 255, 255)");
  expect(await page.evaluate(css("body", "fontFamily"))).toContain("Space Grotesk");
  await expect(look.getByRole("button", { name: "Lila (standard)" })).toHaveAttribute("aria-pressed", "true");

  try {
    // Ett färdigt förslag: förhandsvisningen ändras direkt, sidan först när det sparas.
    await look.getByRole("button", { name: "Petrol" }).click();
    await expect(look.getByTestId("theme-preview")).toHaveAttribute("style", /--color-brand:\s*#06777b/);
    expect(await page.evaluate(css(ACTIVE, "backgroundImage"))).toContain("rgb(107, 63, 212)");
    await look.getByRole("button", { name: "Spara utseendet" }).click();
    await expect(look.getByRole("status")).toHaveText("Sparat.");
    await expect(page.locator("html")).toHaveAttribute("style", /--color-brand:\s*#06777b/);
    expect(await page.evaluate(css(ACTIVE, "backgroundImage"))).toContain("rgb(6, 119, 123)");
    expect(await page.evaluate(css("body", "fontFamily"))).toContain("Poppins");
    // Utseendet följer med till alla sidor, och statusfärgerna är desamma som förut.
    await page.goto("/overview");
    expect(await page.evaluate(css("main header", "backgroundImage"))).toContain("rgb(46, 95, 143)");
    const urgent = page.getByRole("region", { name: "Gör det här först" }).getByText("Brådskar").first();
    expect(await urgent.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(251, 230, 220)");
    expect(await urgent.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(178, 58, 14)");

    // Egna färger: en färg som vit text inte går att läsa på går inte att spara.
    await page.goto("/settings");
    await look.getByLabel("Huvudfärg").last().fill("#ffd23f");
    await expect(look.locator("p[role=alert]")).toHaveText("Huvudfärgen är för ljus: vit text går inte att läsa på den. Välj en mörkare färg.");
    await expect(look.getByRole("button", { name: "Spara utseendet" })).toBeDisabled();
    await look.getByLabel("Huvudfärg").last().fill("#2e7d5b");
    await look.getByLabel("Typsnitt").selectOption({ label: "Space Grotesk" });
    await expect(look.locator("p[role=alert]")).toHaveCount(0);
    await look.getByRole("button", { name: "Spara utseendet" }).click();
    await expect(look.getByRole("status")).toHaveText("Sparat.");
    await expect(page.locator("html")).toHaveAttribute("style", /--color-brand:\s*#2e7d5b/);
    expect(await page.evaluate(css("body", "fontFamily"))).toContain("Space Grotesk");

    // Ändringen står i loggen, val för val.
    await page.goto("/log");
    const entry = page.getByRole("main").getByRole("listitem").filter({ hasText: "Ändrade företagets inställningar" }).first();
    await expect(entry).toContainText("Huvudfärg");
    await expect(entry).toContainText("#2e7d5b");
    await expect(entry).toContainText("Typsnitt");
  } finally {
    // Tillbaka till standarden, så att de andra testerna börjar likadant.
    await page.goto("/settings");
    await look.getByRole("button", { name: "Lila (standard)" }).click();
    await look.getByRole("button", { name: "Spara utseendet" }).click();
    await expect(page.locator("html")).not.toHaveAttribute("style", /--color-brand/);
  }
  expect(await page.evaluate(css(ACTIVE, "backgroundImage"))).toContain("rgb(107, 63, 212)");
});

test("menyn går att fälla ihop, och minns det", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 768, "På smal skärm ligger menyn överst och fälls inte ihop.");
  await openDemo(page);
  const menu = page.locator("aside");
  const wide = (await menu.boundingBox())!.width;
  await page.getByRole("button", { name: "Fäll ihop menyn" }).click();
  await expect(page.getByRole("button", { name: "Fäll ut menyn" })).toHaveAttribute("aria-expanded", "false");
  await expect.poll(async () => (await menu.boundingBox())!.width).toBeLessThan(wide / 2);
  // Menyvalen finns kvar för skärmläsare och går att använda.
  await page.getByRole("navigation", { name: "Meny" }).getByRole("link", { name: "Handlingsplan" }).click();
  await expect(page.getByRole("heading", { name: "Handlingsplan", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Fäll ut menyn" })).toBeVisible();
  await page.getByRole("button", { name: "Fäll ut menyn" }).click();
  await expect(page.getByRole("button", { name: "Fäll ihop menyn" })).toHaveAttribute("aria-expanded", "true");
});

test("bara den ansvariga ändrar utseendet", async ({ page }) => {
  await openDemo(page, "staff");
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Utseende" })).toHaveCount(0);
});
