import { expect, test } from "@playwright/test";
import { nav, newCompany, unique } from "./helpers";

// Gemensamma underlag (docs/grunden.md): den ansvariga kopierar checklistor från en enhet till en annan där
// hen också är ansvarig. Inget skrivs över. Testet lägger upp ett eget företag med två enheter.

test("gemensamma underlag: en checklista kopieras till en annan enhet, och en gång till ändrar ingenting", async ({ page }) => {
  const company = unique(page, "Förskolorna Dela");
  await newCompany(page, { company, admin: "Rut Rektor", pack: "Förskola" });
  const main = page.getByRole("main");

  // En checklista på den första enheten, från paketets förslag.
  await page.goto("/checks/new?template=forskola-garden");
  await page.getByRole("button", { name: "Lägg upp checklistan" }).click();
  await nav(page).getByRole("link", { name: /^Kontroller/ }).click();
  await expect(main).toContainText("Gårdskontroll");

  // Med en enda enhet finns inget att kopiera till.
  await page.goto("/units/share");
  await expect(main).toContainText("Du är inte ansvarig på någon annan enhet.");

  // En enhet till.
  await page.goto("/settings/units");
  await page.getByLabel("Enhetens namn").fill("Förskolan Linden");
  await page.getByRole("button", { name: "Lägg till enheten" }).click();
  await expect(main.getByRole("status")).toContainText("Enheten Förskolan Linden är tillagd.");

  // Kopiera: checklistorna är förvalda, och målet måste väljas.
  await page.goto("/units");
  await page.getByRole("link", { name: "Gemensamma underlag" }).click();
  await expect(page.getByRole("heading", { name: "Gemensamma underlag", level: 1 })).toBeVisible();
  await expect(main).toContainText("Inget skrivs över.");
  await expect(main.getByLabel("Checklistor")).toBeChecked();
  await expect(main).toContainText("1 checklistor, med punkter och hur ofta.");
  const copy = page.getByRole("button", { name: "Kopiera" });
  await copy.click();
  await expect(main.getByRole("alert")).toHaveText("Välj minst en enhet att kopiera till.");
  await main.getByLabel("Förskolan Linden").check();
  await copy.click();
  await expect(main.getByRole("status")).toContainText("Förskolan Linden: Checklistor: 1 tillagda, 0 fanns redan.");
  // En gång till lägger inte in något nytt.
  await copy.click();
  await expect(main.getByRole("status")).toContainText("Förskolan Linden: Checklistor: 0 tillagda, 1 fanns redan.");

  // På den andra enheten finns checklistan, och ändringsloggen där säger vem som lade in den.
  await page.goto("/units");
  await main.getByRole("button", { name: "Byt till Förskolan Linden" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await nav(page).getByRole("link", { name: /^Kontroller/ }).click();
  await expect(main).toContainText("Gårdskontroll");
  await page.goto("/log");
  await expect(main).toContainText("Gårdskontroll");
  await expect(main).toContainText("Rut Rektor");
});
