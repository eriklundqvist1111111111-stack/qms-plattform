import { expect, test, type Page } from "@playwright/test";
import { codeAt } from "../src/core/totp";
import { newCompany, OWNER_KEY, unique } from "./helpers";

// Tvåstegsinloggning (docs/sakerhet.md): slå på med en kod från appen, logga in med kod och med reservkod,
// kravet för ansvariga och återställning. Testet räknar koderna själv, som appen i mobilen gör.

const PASSWORD = "testets-losenord-1";

async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("E-post").fill(email);
  await page.getByLabel("Lösenord").fill(password);
  await page.getByRole("button", { name: "Logga in" }).click();
}

async function logOut(page: Page) {
  await page.goto("/settings");
  await page.getByRole("main").getByRole("button", { name: "Logga ut" }).click();
  await expect(page).toHaveURL(/\/$/);
}

/** Slår på tvåstegsinloggning på sidan /two-step. Svarar med hemligheten och reservkoderna. */
async function turnOn(page: Page) {
  await page.getByRole("button", { name: "Slå på tvåstegsinloggning" }).click();
  await expect(page.getByRole("img", { name: "QR-kod till appen" })).toBeVisible();
  const secret = (await page.getByTestId("two-step-key").textContent())!.replace(/\s/g, "");
  expect(secret).toMatch(/^[A-Z2-7]{32}$/);
  await page.getByLabel("Kod från appen").fill("000000");
  await page.getByRole("button", { name: "Bekräfta och slå på" }).click();
  await expect(page.locator("p[role=alert]")).toContainText("Koden stämmer inte.");
  await page.getByLabel("Kod från appen").fill(codeAt(secret, Date.now()));
  await page.getByRole("button", { name: "Bekräfta och slå på" }).click();
  const list = page.getByRole("list", { name: "Dina reservkoder" }).getByRole("listitem");
  await expect(list).toHaveCount(10);
  const codes = await list.allTextContents();
  await page.getByRole("button", { name: "Jag har sparat koderna" }).click();
  await expect(page.getByText("Påslagen sedan")).toBeVisible();
  return { secret, codes };
}

test("tvåstegsinloggning: slå på, logga in med kod och reservkod, kräv av ansvariga och återställ", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const email = await newCompany(page, { company: unique(page, "Tvåstegsföretaget"), admin: "Rut Rektor" });

  // Från början är det avstängt, och kravet går inte att slå på förrän man har det själv.
  await page.goto("/settings");
  const you = page.getByRole("region", { name: "Ditt konto" });
  await expect(you).toContainText("Avstängd");
  const need = page.getByRole("region", { name: "Kräv tvåstegsinloggning av ansvariga" });
  await expect(need).toContainText("Inget krav");
  await expect(need).toContainText("Slå på tvåstegsinloggning för dig själv först.");
  await expect(need.getByRole("button", { name: "Kräv av ansvariga" })).toBeDisabled();

  await you.getByRole("link", { name: "Öppna tvåstegsinloggning" }).click();
  await expect(page.getByRole("heading", { name: "Tvåstegsinloggning", level: 1 })).toBeVisible();
  const rut = await turnOn(page);
  await expect(page.getByText("Reservkoder kvar: 10 av 10.")).toBeVisible();

  // Kravet för ansvariga, och en ansvarig till.
  await page.goto("/settings");
  await need.getByRole("button", { name: "Kräv av ansvariga" }).click();
  await expect(need).toContainText("Kravet gäller");
  await page.getByText("+ Bjud in en användare").click();
  await page.getByLabel("Namn", { exact: true }).fill("Kim Kollega");
  await page.getByLabel("E-post", { exact: true }).fill(`kim-${email}`);
  await page.getByLabel("Roll", { exact: true }).selectOption("ADMIN");
  await page.getByRole("button", { name: "Skapa inbjudan" }).click();
  const invite = await page.getByLabel("Länk till inbjudan").inputValue();

  // Den nya ansvariga kommer ingenstans förrän tvåstegsinloggningen är påslagen.
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto(new URL(invite).pathname);
  await p2.getByLabel("Lösenord (minst 12 tecken)").fill("kollegans-losenord-3");
  await p2.getByLabel("Samma lösenord igen").fill("kollegans-losenord-3");
  await p2.getByRole("button", { name: "Spara och logga in" }).click();
  await expect(p2).toHaveURL(/\/two-step$/);
  await expect(p2.getByRole("status").filter({ hasText: "kräver tvåstegsinloggning av sina ansvariga" })).toBeVisible();
  await p2.goto("/settings");
  await expect(p2).toHaveURL(/\/two-step$/);
  await p2.goto("/documents");
  await expect(p2).toHaveURL(/\/two-step$/);
  await turnOn(p2);
  await p2.goto("/overview");
  await expect(p2).toHaveURL(/\/overview$/);
  await other.close();

  // Logga in igen: lösenordet räcker inte. Fel kod stoppas, och koden som redan är använd går inte en gång till.
  await logOut(page);
  await logIn(page, email);
  await expect(page).toHaveURL(/\/login\/code$/);
  await expect(page.getByRole("heading", { name: "Skriv koden från appen" })).toBeVisible();
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/login$/);
  await logIn(page, email);
  await page.getByLabel("Kod", { exact: true }).fill("123456");
  await page.getByRole("button", { name: "Logga in" }).click();
  await expect(page.locator("p[role=alert]")).toContainText("Koden stämmer inte.");
  // Nästa kod i appen (koden som slog på är förbrukad).
  await page.getByLabel("Kod", { exact: true }).fill(codeAt(rut.secret, Date.now() + 30_000));
  await page.getByRole("button", { name: "Logga in" }).click();
  await expect(page).toHaveURL(/\/overview$/);

  // Utan mobilen: en reservkod, som då är förbrukad. Den här webbläsaren ska inte frågas igen.
  await logOut(page);
  await logIn(page, email);
  await page.getByLabel("Kod", { exact: true }).fill(rut.codes[0]!.toLowerCase());
  await page.getByLabel("Fråga inte efter kod på den här enheten på 30 dagar").check();
  await page.getByRole("button", { name: "Logga in" }).click();
  await expect(page).toHaveURL(/\/two-step\?used=1$/);
  await expect(page.getByText("Du loggade in med en reservkod. Den är nu förbrukad.")).toBeVisible();
  await expect(page.getByText("Reservkoder kvar: 9 av 10.")).toBeVisible();
  await expect(page.getByText("Webbläsare som slipper frågan om kod just nu: 1.")).toBeVisible();
  await logOut(page);
  await logIn(page, email);
  await expect(page).toHaveURL(/\/overview$/);
  // Samma reservkod fungerar inte en gång till, i en webbläsare som inte är betrodd.
  const third = await browser.newContext();
  const p3 = await third.newPage();
  await logIn(p3, email);
  await p3.getByLabel("Kod", { exact: true }).fill(rut.codes[0]!);
  await p3.getByRole("button", { name: "Logga in" }).click();
  await expect(p3.locator("p[role=alert]")).toContainText("Koden stämmer inte.");
  await third.close();

  // Den ansvariga stänger av tvåstegsinloggningen för kollegan (tappad mobil). Det står i ändringsloggen.
  await page.goto("/settings");
  const kim = page.getByRole("region", { name: "Användare" }).getByRole("listitem").filter({ hasText: "Kim Kollega" });
  await expect(kim).toContainText("Tvåsteg");
  page.once("dialog", (d) => d.accept());
  await kim.getByRole("button", { name: "Stäng av tvåsteg" }).click();
  await expect(kim.getByRole("button", { name: "Stäng av tvåsteg" })).toHaveCount(0);
  await page.goto("/log");
  await expect(page.getByText(`${email} slog på tvåstegsinloggning`, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(`Tvåstegsinloggningen stängdes av för kim-${email}`, { exact: true }).first()).toBeVisible();

  // Ägaren av tjänsten kan stänga av för den som inte har någon annan att be.
  await page.goto("/owner");
  await page.getByLabel("Nyckel").fill(OWNER_KEY);
  await page.getByRole("button", { name: "Öppna", exact: true }).click();
  const reset = page.getByRole("region", { name: "Stäng av tvåstegsinloggning" });
  await reset.getByLabel("Personens e-post").fill("finns-inte@test.invalid");
  await reset.getByRole("button", { name: "Stäng av" }).click();
  await expect(reset.getByRole("alert")).toContainText("Ingen med den e-posten har tvåstegsinloggning påslagen.");
  await reset.getByLabel("Personens e-post").fill(email);
  await reset.getByRole("button", { name: "Stäng av" }).click();
  await expect(reset.getByRole("status")).toContainText(`Tvåstegsinloggningen är avstängd för ${email}.`);
  await page.getByRole("button", { name: "Lås sidan" }).click();
  // Kravet gäller fortfarande: den ansvariga skickas till sidan för att slå på det igen.
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/two-step$/);
});
