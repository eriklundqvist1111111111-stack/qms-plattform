import { expect, test, type Page } from "@playwright/test";
import { codeAt } from "../src/core/totp";
import { newCompany, OWNER_KEY, unique } from "./helpers";

// Nytt lösenord via en länk (docs/kunder.md): den ansvariga skapar en åt sin personal, och ägaren åt den
// ansvariga. Gamla inloggningar loggas ut, och länken tar ingen förbi tvåstegsinloggningen.

async function choose(page: Page, link: string, password: string) {
  await page.goto(new URL(link).pathname);
  await page.getByLabel("Lösenord (minst 12 tecken)").fill(password);
  await page.getByLabel("Samma lösenord igen").fill(password);
  await page.getByRole("button", { name: "Spara och logga in" }).click();
}

async function logIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("E-post").fill(email);
  await page.getByLabel("Lösenord").fill(password);
  await page.getByRole("button", { name: "Logga in" }).click();
}

test("nytt lösenord via länk: från den ansvariga och från ägaren, och aldrig förbi tvåstegsinloggningen", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const email = await newCompany(page, { company: unique(page, "Lösenordsföretaget"), admin: "Rut Rektor" });

  // En kollega som har valt sitt lösenord och är inloggad.
  await page.goto("/settings");
  await page.getByText("+ Bjud in en användare").click();
  await page.getByLabel("Namn", { exact: true }).fill("Kim Kollega");
  await page.getByLabel("E-post", { exact: true }).fill(`kim-${email}`);
  await page.getByLabel("Roll", { exact: true }).selectOption("STAFF");
  await page.getByRole("button", { name: "Skapa inbjudan" }).click();
  const invite = await page.getByLabel("Länk till inbjudan").inputValue();
  const kimContext = await browser.newContext();
  const kim = await kimContext.newPage();
  await choose(kim, invite, "kollegans-losenord-3");
  await expect(kim).toHaveURL(/\/overview$/);

  // Den ansvariga skapar en lösenordslänk åt kollegan, men inte åt sig själv.
  await page.goto("/settings");
  const users = page.getByRole("region", { name: "Användare" }).getByRole("listitem");
  await expect(users.filter({ hasText: "Rut Rektor" }).getByRole("button", { name: "Ny lösenordslänk" })).toHaveCount(0);
  await users.filter({ hasText: "Kim Kollega" }).getByRole("button", { name: "Ny lösenordslänk" }).click();
  const link = await page.getByLabel("Lösenordslänk").inputValue();
  expect(link).toMatch(/\/invite\/[\w-]{20,}$/);

  // Kollegan väljer ett nytt lösenord i en annan webbläsare. Den gamla inloggningen loggas ut.
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto(new URL(link).pathname);
  await expect(p2.getByRole("heading", { name: "Välj ett nytt lösenord" })).toBeVisible();
  await expect(p2.getByText(`Nytt lösenord för kim-${email}.`)).toBeVisible();
  await choose(p2, link, "ett-nytt-losenord-77");
  await expect(p2).toHaveURL(/\/overview$/);
  await kim.goto("/overview");
  await expect(kim).toHaveURL(/\/login$/);
  // Det gamla lösenordet gäller inte, det nya gör det, och länken fungerar bara en gång.
  await logIn(kim, `kim-${email}`, "kollegans-losenord-3");
  await expect(kim.locator("p[role=alert]")).toHaveText("Fel e-post eller lösenord.");
  await logIn(kim, `kim-${email}`, "ett-nytt-losenord-77");
  await expect(kim).toHaveURL(/\/overview$/);
  await kim.goto(new URL(link).pathname);
  await expect(kim.getByRole("heading", { name: "Länken gäller inte längre" })).toBeVisible();
  await kimContext.close();
  await other.close();
  await page.goto("/log");
  await expect(page.getByText("Skapade en lösenordslänk till Kim Kollega", { exact: true }).first()).toBeVisible();

  // Den ansvariga slår på tvåstegsinloggning, och glömmer sedan sitt lösenord.
  await page.goto("/two-step");
  await page.getByRole("button", { name: "Slå på tvåstegsinloggning" }).click();
  const secret = (await page.getByTestId("two-step-key").textContent())!.replace(/\s/g, "");
  await page.getByLabel("Kod från appen").fill(codeAt(secret, Date.now()));
  await page.getByRole("button", { name: "Bekräfta och slå på" }).click();
  await page.getByRole("button", { name: "Jag har sparat koderna" }).click();
  await expect(page.getByText("Påslagen sedan")).toBeVisible();

  // Ägaren skapar en länk åt den ansvariga.
  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  // Kunden hittas också på användarens e-post, och knappen sitter vid rätt person på kundens sida.
  await owner.goto("/owner?tab=customers");
  await owner.getByLabel("Nyckel").fill(OWNER_KEY);
  await owner.getByRole("button", { name: "Öppna", exact: true }).click();
  await owner.getByLabel("Sök företag").fill("finns-inte@test.invalid");
  await owner.getByRole("button", { name: "Sök", exact: true }).click();
  await expect(owner.getByText("Inget företag stämmer med sökningen.")).toBeVisible();
  await owner.getByLabel("Sök företag").fill(email);
  await owner.getByRole("button", { name: "Sök", exact: true }).click();
  await expect(owner.getByText("Visar 1 av")).toBeVisible();
  await owner.getByRole("region", { name: "Företag" }).getByRole("link", { name: /^Öppna / }).click();
  const form = owner.getByRole("region", { name: "Användare" }).getByRole("listitem").filter({ has: owner.getByRole("link", { name: email, exact: true }) });
  await expect(form).toContainText("Tvåsteg på");
  await form.getByRole("button", { name: "Skapa en lösenordslänk till Rut Rektor" }).click();
  await expect(form).toContainText(`Skicka länken till Rut Rektor (${email}).`);
  const ownerLink = await form.getByRole("textbox", { name: "Nytt lösenord åt en kund" }).inputValue();
  await ownerContext.close();

  // Länken byter lösenordet, men koden från appen krävs fortfarande.
  const third = await browser.newContext();
  const p3 = await third.newPage();
  await choose(p3, ownerLink, "rektorns-nya-losenord-9");
  await expect(p3).toHaveURL(/\/login\/code$/);
  await p3.goto("/overview");
  await expect(p3).toHaveURL(/\/login$/);
  await logIn(p3, email, "rektorns-nya-losenord-9");
  await p3.getByLabel("Kod", { exact: true }).fill(codeAt(secret, Date.now() + 30_000));
  await p3.getByRole("button", { name: "Logga in" }).click();
  await expect(p3).toHaveURL(/\/overview$/);
  // Den gamla inloggningen är utloggad, och ändringsloggen säger vem som skapade länken.
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/login$/);
  await p3.goto("/log");
  await expect(p3.getByText("Skapade en lösenordslänk till Rut Rektor", { exact: true }).first()).toBeVisible();
  await third.close();
});
