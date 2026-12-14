import { expect, test } from "@playwright/test";
import { demoLink, nav, openDemo } from "./helpers";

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
  await p2.goto(demoLink("staff"));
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

test("varningstiden gäller åtgärderna och alla moduler med datum", async ({ page }) => {
  await openDemo(page);
  await page.goto("/settings");
  const warn = page.getByRole("region", { name: "Varningstid" });
  await expect(warn.getByLabel("Varna så här många dagar i förväg")).toHaveValue("30");
  await warn.getByLabel("Varna så här många dagar i förväg").fill("40");
  await warn.getByRole("button", { name: "Spara varningstiden" }).click();
  await expect(warn.getByRole("status")).toHaveText("Sparat.");
  try {
    // Fler dokument visas som Snart, och översikten säger samma antal dagar.
    await page.goto("/documents");
    await expect(page.getByRole("link", { name: /^Snart \(2\)$/ })).toBeVisible();
    await page.goto("/overview");
    await expect(page.getByRole("region", { name: "Snart" })).toContainText("Ska vara klart inom 40 dagar.");
    await page.goto("/year");
    await expect(page.getByText("5 aktiviteter. 1 är försenade och 1 ska göras inom 40 dagar.")).toBeVisible();
  } finally {
    await page.goto("/settings");
    await warn.getByLabel("Varna så här många dagar i förväg").fill("30");
    await warn.getByRole("button", { name: "Spara varningstiden" }).click();
    await expect(warn.getByRole("status")).toHaveText("Sparat.");
  }
  await page.goto("/documents");
  await expect(page.getByRole("link", { name: /^Snart \(1\)$/ })).toBeVisible();

  // Personalen ser inte inställningen.
  await openDemo(page, "staff");
  await page.goto("/settings");
  await expect(page.getByRole("region", { name: "Varningstid" })).toHaveCount(0);
});
