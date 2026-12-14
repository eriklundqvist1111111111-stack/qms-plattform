import { expect, test } from "@playwright/test";
import { nav, openDemo, unique } from "./helpers";

test("läsaren ser allt men kan inte ändra något", async ({ page }) => {
  await openDemo(page, "reader");
  await expect(page.getByText("Du har läsbehörighet: du ser allt men kan inte ändra något.")).toBeVisible();
  await nav(page).getByRole("link", { name: "Handlingsplan" }).click();
  await expect(page.getByRole("main").getByRole("listitem").first()).toContainText("Byt ut den trasiga stegen i lagret");
  await expect(page.getByText("+ Lägg till en åtgärd")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Markera som klar/ })).toHaveCount(0);
  await expect(page.getByText("Ändra", { exact: true })).toHaveCount(0);
  // Läsaren (t.ex. en revisor) kommer åt ändringsloggen, men inte användarna eller modulerna.
  await nav(page).getByRole("link", { name: "Inställningar" }).click();
  await expect(page.getByText("Inloggad som Rut Sand (Läsare).")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Användare" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Företaget" })).toHaveCount(0);
  await page.getByRole("link", { name: "Öppna ändringsloggen" }).click();
  await expect(page.getByRole("heading", { name: "Ändringslogg", level: 1 })).toBeVisible();
  await expect(page.getByRole("main").getByRole("listitem").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Kontrollera loggen" })).toBeVisible();
});

test("personalen arbetar med handlingsplanen men sköter inte inställningarna", async ({ page }) => {
  await openDemo(page, "staff");
  await nav(page).getByRole("link", { name: "Handlingsplan" }).click();
  await expect(page.getByRole("link", { name: /^Mina \(2\)$/ })).toBeVisible();
  const title = unique(page, "Smörj portarna");
  await page.getByText("+ Lägg till en åtgärd").click();
  await page.locator("#new-title").fill(title);
  await page.getByRole("button", { name: "Lägg till", exact: true }).click();
  const row = page.getByRole("main").getByRole("listitem").filter({ hasText: title });
  await expect(row).toBeVisible();
  // Personalen kan bocka av men inte ta bort.
  await row.getByText("Ändra", { exact: true }).click();
  await expect(row.getByRole("button", { name: "Ta bort" })).toHaveCount(0);
  await page.getByRole("button", { name: `Markera som klar: ${title}` }).click();
  await row.getByRole("button", { name: "Markera som klar", exact: true }).click();
  await expect(row).toHaveCount(0);

  await nav(page).getByRole("link", { name: "Inställningar" }).click();
  await expect(page.getByText("Inloggad som Johan Berg (Personal).")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Användare" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Öppna ändringsloggen" })).toHaveCount(0);
  await page.goto("/log");
  await expect(page).toHaveURL(/\/settings$/);
});

test("skyddsombudet har samma delar som personalen", async ({ page }) => {
  await openDemo(page, "safety");
  await page.goto("/settings");
  await expect(page.getByText("Inloggad som Lena Holm (Skyddsombud).")).toBeVisible();
  await page.goto("/plan?show=mine");
  await expect(page.getByRole("main").getByRole("listitem")).toContainText(["Beställ nya skyddsglasögon"]);
});
