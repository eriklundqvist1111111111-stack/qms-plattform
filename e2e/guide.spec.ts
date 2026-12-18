import { expect, test, type Page } from "@playwright/test";
import { nav, openDemo, unique } from "./helpers";

// Branschpaketen och Kom igång-guiden (docs/guiden.md). Det första testet lägger upp ett eget företag på
// ägarsidan, så att demons handlingsplan inte ändras (andra tester räknar åtgärderna där).
const OWNER_KEY = "e2e-agarnyckel-0123456789";

/** Svarar på en fråga och väntar tills svaret är sparat. */
async function answer(page: Page, question: string, value: "Ja" | "Nej" | "Vet inte") {
  await page.getByRole("group", { name: question }).getByRole("button", { name: value, exact: true }).click();
  await expect(page.getByTestId("guide-questions")).toHaveAttribute("aria-busy", "false");
}

test("ägaren lägger upp ett företag med paket, och guidens Nej blir åtgärder", async ({ page }) => {
  const company = unique(page, "Guideföretaget");
  const email = `guide-${Date.now()}@test.invalid`;

  // Ägaren lägger upp företaget med paketet Allmänt företag.
  await page.goto("/owner?tab=customers");
  await page.getByLabel("Nyckel").fill(OWNER_KEY);
  await page.getByRole("button", { name: "Öppna", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Företag", exact: true })).toBeVisible();
  await page.getByText("+ Lägg upp ett nytt företag").click();
  await expect(page.getByLabel("Paket").locator("option")).toHaveText(["Allmänt företag", "Kök", "Förskola", "Bara dokumenten"]);
  await page.getByLabel("Företagets namn").fill(company);
  await page.getByLabel("Den ansvarigas namn").fill("Gun Guide");
  // En e-postadress som redan används stoppas.
  await page.getByLabel("Den ansvarigas e-post").fill("anna@demo.invalid");
  await page.getByRole("button", { name: "Lägg upp företaget" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("E-postadressen används redan av någon annan.");
  await page.getByLabel("Den ansvarigas e-post").fill(email);
  await page.getByRole("button", { name: "Lägg upp företaget" }).click();
  const link = await page.getByLabel(`Länk till ${company}`).inputValue();
  expect(link).toMatch(/\/invite\/[\w-]{20,}$/);
  await expect(page.getByText("Skicka länken till Gun Guide. Den gäller i 7 dagar och visas bara nu.")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: company })).toContainText("Allmänt företag");
  await page.getByRole("button", { name: "Lås sidan" }).click();

  // Den ansvariga väljer lösenord och kommer in. Paketets moduler är på, och översikten börjar med guiden.
  await page.goto(new URL(link).pathname);
  await expect(page.getByRole("heading", { name: "Välkommen, Gun Guide!" })).toBeVisible();
  await page.getByLabel("Lösenord (minst 12 tecken)").fill("guidens-losenord-1");
  await page.getByLabel("Samma lösenord igen").fill("guidens-losenord-1");
  await page.getByRole("button", { name: "Spara och logga in" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  for (const name of ["Kom igång", "Avvikelser", "Kontroller", "Risker", "Arbetsmiljö", "Brandskydd", "Kompetens", "Revision", "Dokument", "Året"]) await expect(nav(page).getByRole("link", { name, exact: true })).toBeVisible();
  const todo = page.getByRole("region", { name: "Gör det här först" }).getByRole("listitem");
  await expect(todo).toHaveCount(1);
  await expect(todo.first()).toContainText("Börja med Kom igång-guiden");
  await expect(todo.first()).toContainText("37 frågor kvar.");

  // Guiden: sju områden, inget påbörjat.
  await nav(page).getByRole("link", { name: "Kom igång", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Låt oss se var ni står", level: 1 })).toBeVisible();
  const areas = page.getByRole("region", { name: "Områden" }).getByRole("listitem");
  await expect(areas).toHaveCount(7);
  await expect(areas.first()).toContainText("Ansvar");
  await expect(areas.first()).toContainText("Inte påbörjat");
  await expect(page.getByText("Frågorna kommer från paketet Allmänt företag.")).toBeVisible();
  await page.getByRole("link", { name: "Starta guiden" }).click();
  await expect(page).toHaveURL(/\/guide\/ansvar$/);
  await expect(page.getByRole("heading", { name: "Ansvar", level: 1 })).toBeVisible();

  // Nej och Vet inte visar vilken åtgärd det blir. Ja gör det inte.
  const daily = "Är det bestämt vem som sköter arbetsmiljöarbetet i vardagen?";
  await answer(page, daily, "Nej");
  await expect(page.getByText("Blir en åtgärd: Bestäm vem som sköter arbetsmiljöarbetet i vardagen")).toBeVisible();
  await answer(page, "Har ni ett skyddsombud, eller vet ni vilket regionalt skyddsombud ni kan vända er till?", "Vet inte");
  await expect(page.getByText("Blir en åtgärd: Ta reda på vem som är ert skyddsombud")).toBeVisible();
  await answer(page, "Är arbetsmiljöuppgifterna fördelade skriftligt, så att det står vem som gör vad?", "Ja");
  await answer(page, "Är det bestämt vem som ansvarar för brandskyddet, ni eller hyresvärden?", "Ja");
  await answer(page, "Är det bestämt vem som ansvarar för kvaliteten och tar hand om avvikelser och reklamationer?", "Ja");
  await expect(page.getByText(/^Blir en åtgärd:/)).toHaveCount(2);

  // Läget syns i guiden, och svaren finns kvar.
  await page.getByRole("link", { name: "Till guiden" }).click();
  await expect(page.getByRole("heading", { name: "Fortsätt där ni slutade", level: 1 })).toBeVisible();
  await expect(page.getByText("5 av 37 frågor är besvarade.")).toBeVisible();
  await expect(areas.first()).toContainText("3 av 5 på plats");
  await expect(areas.first()).toContainText("Lite kvar");

  // Åtgärderna ligger i handlingsplanen med guiden som källa, den ansvariga och ett datum. De går inte att ta bort.
  await page.goto("/plan");
  const action = page.getByRole("listitem").filter({ hasText: "Bestäm vem som sköter arbetsmiljöarbetet i vardagen" });
  await expect(action).toContainText("Arbetsgivaren har alltid ansvaret, men någon behöver hålla i arbetet.");
  await expect(action).toContainText("Gun Guide");
  await expect(action.getByRole("link", { name: "Kom igång-guiden" })).toBeVisible();
  await expect(action.getByRole("button", { name: "Ta bort" })).toHaveCount(0);
  await expect(page.getByRole("listitem").filter({ hasText: "Ta reda på vem som är ert skyddsombud" })).toBeVisible();

  // Svaret ändras till Ja: åtgärden bockas av.
  await action.getByRole("link", { name: "Kom igång-guiden" }).click();
  await page.getByRole("link", { name: /Ansvar/ }).click();
  await expect(page.getByRole("group", { name: daily }).getByRole("button", { name: "Nej", exact: true })).toHaveAttribute("aria-pressed", "true");
  await answer(page, daily, "Ja");
  await page.goto("/plan");
  await expect(action).toHaveCount(0);
  await page.goto("/plan?show=done");
  await expect(action).toContainText("Besvarat Ja i guiden.");

  // Paketets checklista: frågan om brandskyddet leder till ett färdigt förslag.
  await page.goto("/guide/brandskydd");
  await answer(page, "Kontrollerar ni brandskyddet regelbundet: släckare, varnare och utrymningsvägar?", "Nej");
  await page.getByRole("link", { name: "Använd checklistan i appen" }).click();
  await expect(page).toHaveURL(/\/checks\/new\?template=brandskydd$/);
  await expect(page.getByRole("navigation", { name: "Börja från ett förslag" }).getByRole("link")).toHaveText(["Tom checklista", "Skyddsrond", "Kontroll av brandskyddet", "Kontroll av första hjälpen"]);
  await expect(page.locator("#chk-name")).toHaveValue("Kontroll av brandskyddet");
  await expect(page.locator("#chk-items")).toHaveValue(/Brandsläckarna hänger på plats och är plomberade\n/);
  await expect(page.locator("#chk-interval")).toHaveValue("m3");
  await page.getByRole("button", { name: "Lägg upp checklistan" }).click();
  await expect(page.getByRole("heading", { name: "Kontroll av brandskyddet", level: 1 })).toBeVisible();

  // Appen ser själv att checklistan finns: frågan är besvarad och går inte att ändra.
  await page.goto("/guide/appen");
  const first = page.getByRole("group", { name: "Har ni lagt in en första checklista för era kontroller eller ronder?" });
  await expect(first.getByRole("button", { name: "Ja", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(first.getByRole("button", { name: "Nej", exact: true })).toBeDisabled();
  await expect(page.getByText("Appen ser att det finns en checklista.")).toBeVisible();
  await expect(page.getByText("Besvarad av appen")).toHaveCount(1);

  // En fråga som appen kan se: Nej ger en åtgärd, och när det är gjort bockar appen av den.
  await answer(page, "Har de som ska arbeta i appen fått en egen inloggning?", "Nej");
  await page.getByRole("link", { name: "Lägg till personer" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByText("+ Bjud in en användare").click();
  await page.getByLabel("Namn", { exact: true }).fill("Kim Kollega");
  await page.getByLabel("E-post", { exact: true }).fill(`kollega-${email}`);
  await page.getByRole("button", { name: "Skapa inbjudan" }).click();
  await expect(page.getByLabel("Länk till inbjudan")).toBeVisible();
  await page.goto("/guide/appen");
  await expect(page.getByText("Appen ser att fler än en person har inloggning.")).toBeVisible();
  await expect(page.getByText("Besvarad av appen")).toHaveCount(2);
  await page.goto("/plan?show=done");
  await expect(page.getByRole("listitem").filter({ hasText: "Lägg in de som ska arbeta i appen" })).toContainText("Appen ser att det är gjort.");

  // En avstängd modul: dess fråga ställs inte längre.
  await page.goto("/guide/appen");
  await expect(page.locator("fieldset")).toHaveCount(4);
  await page.goto("/settings/modules");
  await expect(page.getByRole("heading", { name: "Ert paket: Allmänt företag" })).toBeVisible();
  await page.getByRole("switch", { name: "Stäng av Året" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Året" })).toBeVisible();
  await page.goto("/guide/appen");
  await expect(page.locator("fieldset")).toHaveCount(3);
  await expect(page.getByText("Har ni lagt in det som återkommer i Året", { exact: false })).toHaveCount(0);

  // Svaren och det appen gjorde står i ändringsloggen.
  await page.goto("/log");
  await expect(page.getByText(`Svarade Nej på frågan "${daily}" i guiden`, { exact: true })).toBeVisible();
  await expect(page.getByText(`Ändrade svaret på frågan "${daily}" i guiden`, { exact: true })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: 'Bockade av åtgärden "Lägg in de som ska arbeta i appen"' })).toContainText("Guiden");
});

test("demon har guiden halvvägs, och bara den ansvariga svarar", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Kom igång", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Fortsätt där ni slutade", level: 1 })).toBeVisible();
  const areas = page.getByRole("region", { name: "Områden" }).getByRole("listitem");
  await expect(areas).toHaveCount(7);
  await expect(areas.filter({ hasText: "Arbetsmiljön" })).toContainText("7 av 7 på plats");
  await expect(areas.filter({ hasText: "Arbetsmiljön" })).toContainText("På plats");
  // Brandskyddet är ifyllt i demon, så appen har besvarat två av frågorna där själv.
  await expect(areas.filter({ hasText: "Brandskyddet" })).toContainText("2 av 5 besvarade");
  // Leverantörerna och utrustningen är på i demon och i ordning, och ledningens genomgång är gjord, så appen
  // har besvarat de tre frågorna själv.
  await expect(areas.filter({ hasText: "Kvalitet och kunder" })).toContainText("3 av 7 besvarade");
  // Knappen leder till första området med något kvar.
  await page.getByRole("link", { name: "Fortsätt guiden" }).click();
  await expect(page).toHaveURL(/\/guide\/brandskydd$/);
  await expect(page.getByText("Svara som det är i dag. Nej och Vet inte blir åtgärder i handlingsplanen.")).toBeVisible();

  // Personalen ser frågorna och svaren, men kan inte svara.
  await openDemo(page, "staff");
  await page.goto("/guide/ansvar");
  await expect(page.getByText("Bara en ansvarig kan svara på frågorna. Här ser du svaren.")).toBeVisible();
  const group = page.getByRole("group", { name: "Är det bestämt vem som sköter arbetsmiljöarbetet i vardagen?" });
  await expect(group.getByRole("button", { name: "Ja", exact: true })).toHaveAttribute("aria-pressed", "true");
  for (const value of ["Ja", "Nej", "Vet inte"]) await expect(group.getByRole("button", { name: value, exact: true })).toBeDisabled();

  // Ett område som inte finns ger sidan Sidan finns inte.
  await page.goto("/guide/finns-inte");
  await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
});
