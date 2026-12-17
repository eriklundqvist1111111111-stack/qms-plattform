import { expect, test, type Page } from "@playwright/test";
import { newCompany, OWNER_KEY, unique } from "./helpers";

// Byta sitt eget lösenord, och ägaren som tar bort ett avslutat företag med alla uppgifter (docs/kunder.md).

const OLD = "testets-losenord-1";
const NEW = "ett-helt-nytt-losenord-5";

async function logIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("E-post").fill(email);
  await page.getByLabel("Lösenord").fill(password);
  await page.getByRole("button", { name: "Logga in" }).click();
}

test("byt eget lösenord, och ägaren tar bort företaget med alla uppgifter", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const company = unique(page, "Slutföretaget");
  const email = await newCompany(page, { company, admin: "Rut Rektor" });

  // Inloggad på ett ställe till, som ska loggas ut när lösenordet byts.
  const elsewhere = await browser.newContext();
  const p2 = await elsewhere.newPage();
  await logIn(p2, email, OLD);
  await expect(p2).toHaveURL(/\/overview$/);

  await page.goto("/settings");
  const account = page.getByRole("region", { name: "Ditt konto" });
  await account.getByText("+ Byt lösenord").click();
  const fill = async (current: string, password: string, again: string) => {
    await account.getByLabel("Ditt lösenord nu").fill(current);
    await account.getByLabel("Nytt lösenord (minst 12 tecken)").fill(password);
    await account.getByLabel("Samma lösenord igen").fill(again);
    await account.getByRole("button", { name: "Byt lösenord" }).click();
  };
  await fill("fel-losenord-123", NEW, NEW);
  await expect(account.locator("p[role=alert]")).toHaveText("Lösenordet du har nu stämmer inte.");
  await fill(OLD, "kort", "kort");
  await expect(account.locator("p[role=alert]")).toHaveText("Lösenordet måste ha minst 12 tecken.");
  await fill(OLD, NEW, "nagot-annat-losenord-6");
  await expect(account.locator("p[role=alert]")).toHaveText("Lösenorden är inte lika.");
  await fill(OLD, OLD, OLD);
  await expect(account.locator("p[role=alert]")).toHaveText("Det nya lösenordet är samma som det gamla.");
  await fill(OLD, NEW, NEW);
  await expect(account.getByRole("status")).toHaveText("Lösenordet är bytt. Du är utloggad på alla andra ställen.");

  // Den här webbläsaren är kvar, den andra är utloggad, och bara det nya lösenordet gäller.
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/overview$/);
  await p2.goto("/overview");
  await expect(p2).toHaveURL(/\/login$/);
  await logIn(p2, email, OLD);
  await expect(p2.locator("p[role=alert]")).toHaveText("Fel e-post eller lösenord.");
  await logIn(p2, email, NEW);
  await expect(p2).toHaveURL(/\/overview$/);
  await elsewhere.close();
  await page.goto("/log");
  await expect(page.getByText(`${email} valde ett lösenord`, { exact: true }).first()).toBeVisible();

  // Ägaren: ett företag som inte är avslutat går inte att ta bort.
  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  await owner.goto("/owner");
  await owner.getByLabel("Nyckel").fill(OWNER_KEY);
  await owner.getByRole("button", { name: "Öppna", exact: true }).click();
  const companies = owner.getByRole("region", { name: "Företag" });
  const row = companies.getByRole("listitem").filter({ hasText: company }).filter({ hasText: "Ändra läge" });
  await expect(row.getByText("+ Ta bort företaget och alla uppgifter")).toHaveCount(0);
  await row.getByText("+ Ändra läge").click();
  await row.getByLabel("Läge").selectOption({ label: "Avslutad" });
  await row.getByRole("button", { name: "Spara läget" }).click();
  await expect(row.getByRole("status")).toHaveText("Sparat.");

  // Avslutat: namnet ska skrivas av. Sedan är företaget borta, och står bland de borttagna.
  await row.getByText("+ Ta bort företaget och alla uppgifter").click();
  await row.getByLabel("Skriv företagets namn för att bekräfta").fill("Fel namn");
  await row.getByRole("button", { name: "Ta bort allt" }).click();
  await expect(row.locator("p[role=alert]")).toHaveText("Namnet stämmer inte med företagets namn.");
  await row.getByLabel("Skriv företagets namn för att bekräfta").fill(company);
  await row.getByRole("button", { name: "Ta bort allt" }).click();
  await expect(row).toHaveCount(0);
  await expect(companies.getByRole("list", { name: "Borttagna företag" })).toContainText(`${company}: upplagt`);
  await ownerContext.close();

  // Ingen kommer in, och inloggningen säger inte att företaget har funnits.
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/login$/);
  await logIn(page, email, NEW);
  await expect(page.locator("p[role=alert]")).toHaveText("Fel e-post eller lösenord.");
});
