import { expect, test } from "@playwright/test";
import { nav, openDemo } from "./helpers";

test("företagets och enhetens namn", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Inställningar" }).click();
  await page.getByLabel("Företagets namn").fill("Lindqvist Mek & Svets");
  await page.getByLabel("Enhetens namn").fill("Verkstad Norr");
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Sparat." })).toBeVisible();
  await expect(page.locator("aside")).toContainText("Lindqvist Mek & Svets");
  await expect(page.locator("aside")).toContainText("Verkstad Norr");
  // Ett för kort namn sparas inte.
  await page.getByLabel("Företagets namn").fill("x");
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Skriv ett namn.");
  // Tillbaka, så att de andra testerna börjar likadant.
  await page.getByLabel("Företagets namn").fill("Lindqvist Mekaniska");
  await page.getByLabel("Enhetens namn").fill("Verkstaden");
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.locator("aside")).toContainText("Lindqvist Mekaniska");
  await expect(page.locator("aside")).toContainText("Verkstaden");
});

test("användarna: roller, och att stänga av och sätta på", async ({ page, browser }) => {
  await openDemo(page);
  await page.goto("/settings");
  const users = page.getByRole("region", { name: "Användare" });
  const johan = users.getByRole("listitem").filter({ hasText: "Johan Berg" });
  await expect(johan).toContainText("Personal");
  await expect(users.getByRole("listitem").filter({ hasText: "Rut Sand" })).toContainText("Läsare");
  // Ingen kan stänga av sig själv.
  await expect(users.getByRole("listitem").filter({ hasText: "Anna Ek" }).getByRole("button")).toHaveCount(0);

  await johan.getByRole("button", { name: "Stäng av" }).click();
  await expect(johan).toContainText("Avstängd");
  // Johan kommer inte in längre.
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto("/demo?role=staff");
  await expect(p2).toHaveURL(/\/\?demo=missing$/);
  await expect(p2.locator("p[role=alert]")).toHaveText("Demon är inte i ordning just nu. Försök igen om en stund.");
  await other.close();

  await johan.getByRole("button", { name: "Sätt på igen" }).click();
  await expect(johan).not.toContainText("Avstängd");

  // I demon går det inte att bjuda in någon.
  await page.getByText("+ Bjud in en användare").click();
  await page.getByLabel("Namn", { exact: true }).fill("Ny Person");
  await page.getByLabel("E-post", { exact: true }).fill("ny@test.invalid");
  await page.getByRole("button", { name: "Skapa inbjudan" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("I demon går det inte att bjuda in någon.");
});
