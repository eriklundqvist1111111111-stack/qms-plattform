import { expect, test } from "@playwright/test";
import { nav, openDemo, unique } from "./helpers";

const rows = (page: import("@playwright/test").Page) => page.getByRole("main").locator("tbody tr");

test("registret: det som brådskar först, lägen, sökning och filter", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Dokument" }).click();
  await expect(page.getByRole("heading", { name: "Dokument", level: 1 })).toBeVisible();
  await expect(page.getByText("6 dokument i registret. 2 är försenade för granskning och 1 ska granskas inom 30 dagar.")).toBeVisible();
  await expect(rows(page)).toHaveCount(6);
  await expect(rows(page).first()).toContainText("Kalibrering av mätverktyg");
  await expect(rows(page).first()).toContainText("RUT-012 · version 3");
  await expect(rows(page).first()).toContainText("Försenad");
  await expect(rows(page).nth(2)).toContainText("Inom 9 dagar");
  await expect(rows(page).last()).toContainText("Planerad");

  await page.getByRole("link", { name: /^Försenade \(2\)$/ }).click();
  await expect(page).toHaveURL(/status=late/);
  await expect(rows(page)).toHaveCount(2);

  // Sökfältet i menyn leder till registret.
  await page.getByRole("searchbox", { name: "Sök dokument" }).fill("svets");
  await page.getByRole("searchbox", { name: "Sök dokument" }).press("Enter");
  await expect(page).toHaveURL(/\/documents\?q=svets$/);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("INS-031");

  // Område, och ersatta versioner.
  await page.goto("/documents");
  await page.getByLabel("Område").selectOption({ label: "Arbetsmiljö" });
  await page.getByRole("button", { name: "Sök", exact: true }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("Arbetsmiljöpolicy");
  await page.goto("/documents?obsolete=1");
  await expect(rows(page)).toHaveCount(7);
  await expect(rows(page).last()).toContainText("Ersatt");
});

test("ett nytt dokument, en ny version, ändra och ta bort", async ({ page }) => {
  await openDemo(page);
  await page.goto("/documents");
  await page.getByRole("link", { name: "Nytt dokument" }).click();
  const code = unique(page, "TEST").replace(/\s+/g, "-").toUpperCase();

  // Ett ID som redan finns går inte att använda.
  await page.getByLabel("ID-nummer").fill("rut-012");
  await page.getByLabel("Titel").fill("Provdokument");
  await page.getByRole("button", { name: "Lägg in dokumentet" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("ID-numret RUT-012 används redan. Varje ID måste vara unikt.");

  await page.getByLabel("ID-nummer").fill(code);
  await page.getByLabel("Typ").selectOption({ label: "Rutin" });
  await page.getByLabel("Ägare").selectOption({ label: "Lena Holm" });
  await page.getByLabel("Var filen finns").fill("Kvalitet / Prov");
  await page.getByLabel("Signerad").fill("2026-06-01");
  await page.getByLabel("Gäller i").selectOption({ label: "2 år" });
  await expect(page.getByText("Granskas senast 2028-06-01")).toBeVisible();
  await page.getByRole("button", { name: "Lägg in dokumentet" }).click();
  await expect(page.getByRole("heading", { name: "Provdokument", level: 1 })).toBeVisible();
  const details = page.getByRole("region", { name: "Uppgifter" });
  await expect(details).toContainText(code);
  await expect(details).toContainText("Lena Holm");
  await expect(details).toContainText("Kvalitet / Prov");
  await expect(page.getByRole("region", { name: "Gällande version" })).toContainText("Planerad");

  // En ny version: numret måste vara högre, och den förra blir ersatt men finns kvar.
  await page.getByText("+ Registrera en ny version").click();
  const add = page.locator("details", { hasText: "Registrera en ny version" });
  await expect(add.getByLabel("Version")).toHaveValue("2");
  await add.getByLabel("Version").fill("1");
  await add.getByRole("button", { name: "Spara versionen" }).click();
  await expect(add.locator("p[role=alert]")).toHaveText("Versionsnumret måste vara högre än 1.");
  await add.getByLabel("Version").fill("2");
  await add.getByLabel("Signerad").fill("2026-12-01");
  await add.getByLabel("Gäller i").selectOption({ label: "1 år" });
  await add.getByRole("button", { name: "Spara versionen" }).click();
  const history = page.getByRole("region", { name: "Versioner" }).locator("tbody tr");
  await expect(history).toHaveCount(2);
  await expect(history.first()).toContainText("2027-12-01");
  await expect(history.last()).toContainText("Ersatt 2026-12-01");
  await expect(page.getByRole("region", { name: "Gällande version" })).toContainText("2");

  // Ändra uppgifterna.
  await page.getByText("Ändra uppgifterna").click();
  await details.getByLabel("Titel").fill("Provdokument, ändrat");
  await details.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Provdokument, ändrat", level: 1 })).toBeVisible();

  // Allt står i ändringsloggen, med namn i stället för id.
  await page.goto("/log");
  const log = page.getByRole("main").getByRole("listitem");
  await expect(log.filter({ hasText: `Registrerade version 2 av ${code}` })).toBeVisible();
  await expect(log.filter({ hasText: `Version 1 av ${code} ersattes` })).toBeVisible();
  await expect(log.filter({ hasText: `Lade in dokumentet ${code} Provdokument` })).toContainText("Lena Holm");

  // Ta bort: ID-numret skrivs in för att bekräfta.
  await page.goto("/documents?q=" + code);
  await rows(page).first().getByRole("link").click();
  await page.getByText("Ta bort dokumentet").first().click();
  await page.getByLabel("Skriv ID-numret för att bekräfta").fill("fel");
  await page.getByRole("button", { name: "Ta bort dokumentet" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText(`Skriv ${code} för att bekräfta.`);
  await page.getByLabel("Skriv ID-numret för att bekräfta").fill(code.toLowerCase());
  await page.getByRole("button", { name: "Ta bort dokumentet" }).click();
  await expect(page).toHaveURL(/\/documents$/);
  await expect(rows(page)).toHaveCount(6);
});

test("områden, typer och varningstiden", async ({ page }) => {
  await openDemo(page);
  await page.goto("/documents");
  await page.getByRole("link", { name: "Områden och typer" }).click();
  const areas = page.getByRole("region", { name: "Områden" });
  const name = unique(page, "Miljö");
  await areas.getByLabel("Lägg till ett område").fill(name);
  await areas.getByRole("button", { name: "Lägg till" }).click();
  const row = areas.getByRole("listitem").filter({ has: page.getByRole("textbox", { name: `Byt namn: ${name}` }) });
  await expect(row).toContainText("0 dokument");
  // Samma namn två gånger går inte.
  await areas.getByLabel("Lägg till ett område").fill(name);
  await areas.getByRole("button", { name: "Lägg till" }).click();
  await expect(areas.locator("p[role=alert]")).toHaveText("Namnet finns redan.");
  // Ett område som används går inte att ta bort, ett oanvänt går.
  await expect(areas.getByRole("listitem").filter({ hasText: "5 dokument" }).getByRole("button", { name: "Ta bort" })).toHaveCount(0);
  await row.getByRole("button", { name: "Ta bort" }).click();
  await expect(areas.getByRole("textbox", { name: `Byt namn: ${name}` })).toHaveCount(0);

  // Längre varningstid: fler dokument visas som Snart.
  await page.getByLabel("Varna så här många dagar i förväg").fill("40");
  await page.getByRole("region", { name: "Varningstid" }).getByRole("button", { name: "Spara" }).click();
  await expect(page.getByRole("region", { name: "Varningstid" }).getByRole("status")).toHaveText("Sparat.");
  try {
    await page.goto("/documents");
    await expect(page.getByRole("link", { name: /^Snart \(2\)$/ })).toBeVisible();
  } finally {
    await page.goto("/documents/settings");
    await page.getByLabel("Varna så här många dagar i förväg").fill("30");
    await page.getByRole("region", { name: "Varningstid" }).getByRole("button", { name: "Spara" }).click();
    await expect(page.getByRole("region", { name: "Varningstid" }).getByRole("status")).toHaveText("Sparat.");
  }
  await page.goto("/documents");
  await expect(page.getByRole("link", { name: /^Snart \(1\)$/ })).toBeVisible();
});

test("översikten visar granskningarna, och rollerna styr vad som går att göra", async ({ page }) => {
  await openDemo(page, "reader");
  const upcoming = page.getByRole("region", { name: "Kommande granskningar" });
  await expect(upcoming.locator("tbody tr")).toHaveCount(5);
  await expect(upcoming.locator("tbody tr").first()).toContainText("Kalibrering av mätverktyg");
  await expect(upcoming.locator("tbody tr").first()).toContainText("Anna Ek");
  await upcoming.getByRole("link", { name: "Visa alla" }).click();
  await expect(page).toHaveURL(/\/documents$/);
  // Läsaren ser allt men kan inte lägga in eller ändra.
  await expect(page.getByRole("link", { name: "Nytt dokument" })).toHaveCount(0);
  await rows(page).first().getByRole("link").click();
  await expect(page.getByRole("region", { name: "Versioner" })).toBeVisible();
  await expect(page.getByText("Registrera en ny version")).toHaveCount(0);
  await expect(page.getByText("Ändra uppgifterna")).toHaveCount(0);
  await page.goto("/documents/new");
  await expect(page).toHaveURL(/\/overview$/);

  // Personalen lägger in dokument, men sköter inte områden och typer och tar inte bort.
  await openDemo(page, "staff");
  await page.goto("/documents");
  await expect(page.getByRole("link", { name: "Nytt dokument" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Områden och typer" })).toHaveCount(0);
  await page.goto("/documents/settings");
  await expect(page).toHaveURL(/\/overview$/);
  await page.goto("/documents");
  await rows(page).first().getByRole("link").click();
  await expect(page.getByText("Ta bort dokumentet")).toHaveCount(0);
});
