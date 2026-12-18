import { expect, test } from "@playwright/test";
import { nav, openDemo } from "./helpers";

test("startsidan och demon", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ordning på kvalitet och arbetsmiljö, i den storlek ni behöver" })).toBeVisible();
  // Logga in står uppe till höger, och sidan berättar vad appen gör: exempel, delarna, paketen och säkerheten.
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Logga in" })).toHaveAttribute("href", "/login");
  await expect(page.getByRole("heading", { name: "Så här hjälper appen i vardagen" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Så här hjälper appen i vardagen" }).getByRole("listitem")).toHaveCount(6);
  const parts = page.getByRole("region", { name: "Börja med det ni behöver" });
  await expect(parts).toContainText("Dokument");
  await expect(parts).toContainText("Ändringar");
  await expect(parts).toContainText("Färdigt innehåll för er bransch");
  await expect(parts).toContainText("Förskola");
  await expect(page.getByRole("region", { name: "Era uppgifter är era" })).toContainText("Frankfurt");
  // Knappen överst leder till anmälan längst ner, inte in i demon.
  await page.getByRole("link", { name: "Anmäl dig till demon" }).click();
  await expect(page).toHaveURL(/#demo$/);
  // Demon öppnas inte från hemsidan: där anmäler man sig (e2e/demo.spec.ts). Testerna har en personlig länk.
  await expect(page.getByRole("button", { name: "Anmäl mig till demon" })).toBeVisible();
  await openDemo(page);
  await expect(page.getByText("Det här är en demo med påhittade uppgifter.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Översikt", level: 1 })).toBeVisible();
  // Högst tre saker överst: modulernas brådskande saker först, sedan den försenade åtgärden.
  const todo = page.getByRole("region", { name: "Gör det här först" }).getByRole("listitem");
  await expect(todo).toHaveCount(3);
  await expect(todo.first()).toContainText("2 dokument är försenade för granskning");
  await expect(todo.first()).toContainText("Brådskar");
  await expect(todo.nth(1)).toContainText("Skyddsrond är försenad");
  await expect(todo.nth(1)).toContainText("Skulle ha gjorts");
  await expect(todo.nth(2)).toContainText("Byt ut den trasiga stegen i lagret");
  await expect(todo.nth(2)).toContainText("Försenad, skulle vara klar");
  await expect(page.getByRole("region", { name: "Snart" })).toContainText("Beställ nya skyddsglasögon");
});

test("menyn leder till alla delar", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Handlingsplan" }).click();
  await expect(page.getByRole("heading", { name: "Handlingsplan", level: 1 })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Handlingsplan" })).toHaveAttribute("aria-current", "page");
  await nav(page).getByRole("link", { name: "Inställningar" }).click();
  await expect(page.getByText("Inloggad som Anna Ek (Ansvarig).")).toBeVisible();
  await nav(page).getByRole("link", { name: "Översikt" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  // Från översikten till de försenade dokumenten, och till den försenade åtgärden i handlingsplanen.
  const todo = page.getByRole("region", { name: "Gör det här först" }).getByRole("listitem");
  await todo.first().getByRole("link").click();
  await expect(page).toHaveURL(/\/documents\?status=late$/);
  await expect(page.getByRole("link", { name: /^Försenade \(2\)$/ })).toHaveAttribute("aria-current", "page");
  await page.goto("/overview");
  await todo.nth(1).getByRole("link").click();
  await expect(page.getByRole("heading", { name: "Skyddsrond", level: 1 })).toBeVisible();
  await page.goto("/overview");
  await todo.nth(2).getByRole("link").click();
  await expect(page).toHaveURL(/\/plan\?show=late$/);
  await expect(page.getByRole("link", { name: /^Försenade \(1\)$/ })).toHaveAttribute("aria-current", "page");
  // Logga ut finns under Inställningar på alla skärmar.
  await nav(page).getByRole("link", { name: "Inställningar" }).click();
  await page.getByRole("main").getByRole("button", { name: "Logga ut" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/login$/);
});

test("sidorna kräver inloggning", async ({ page }) => {
  for (const path of ["/overview", "/plan", "/settings", "/settings/modules", "/log", "/documents", "/documents/new", "/documents/settings", "/documents/import", "/year", "/year/new", "/reports", "/reports/new", "/reports/settings", "/checks", "/checks/new", "/settings/places"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/login$/);
  }
  await page.getByLabel("E-post").fill("ingen@test.invalid");
  await page.getByLabel("Lösenord").fill("fel-losenord-123");
  await page.getByRole("button", { name: "Logga in" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Fel e-post eller lösenord.");
});

test("en adress som inte finns", async ({ page }) => {
  await openDemo(page);
  await page.goto("/finns-inte");
  await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
});
