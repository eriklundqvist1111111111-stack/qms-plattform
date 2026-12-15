import { expect, test, type Browser, type Page } from "@playwright/test";
import { nav, newCompany, unique } from "./helpers";

// Allergener (docs/allergener.md): rätterna med de 14 allergenerna, kontrollen av hela listan, utskrifterna
// och gästernas sida bakom QR-koden, utan inloggning. Testet lägger upp ett eget kök, så att demon inte ändras.

/** En gäst utan inloggning, i en egen webbläsare med mobilens storlek. */
async function visitor(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  return ctx.newPage();
}

test("allergenlistan: rätter, kontrollen, utskrifterna och gästernas sida via QR-koden", async ({ page, browser }) => {
  const company = unique(page, "Bageri Bullen");
  await newCompany(page, { company, admin: "Bodil Bagare", pack: "Kök" });
  const main = page.getByRole("main");
  await nav(page).getByRole("link", { name: "Allergener", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Allergener", level: 1 })).toBeVisible();
  await expect(page.getByText("Inga rätter är inlagda än.")).toBeVisible();
  const list = page.getByRole("region", { name: "Rätterna" });
  const dish = (name: string) => list.getByRole("listitem").filter({ hasText: name });

  // En rätt sparas bara när någon har tänkt efter: minst en allergen, eller Inga av de 14.
  await page.locator("#new-dish-name").fill("Räksmörgås");
  await page.locator("#new-dish-heading").fill("Lunch");
  await page.getByRole("button", { name: "Lägg till rätten" }).click();
  await expect(main.getByRole("alert")).toHaveText("Kryssa i allergenerna, eller Inga av de 14 allergenerna.");
  for (const a of ["Kräftdjur", "Ägg", "Gluten"]) await page.getByRole("checkbox", { name: new RegExp(`^${a}`) }).check();
  await page.locator("#new-dish-note").fill("Kan fås utan bröd");
  await page.getByRole("button", { name: "Lägg till rätten" }).click();
  // Allergenerna står i ord, alltid i samma ordning.
  await expect(dish("Räksmörgås")).toContainText("Gluten, kräftdjur och ägg");
  await expect(dish("Räksmörgås")).toContainText("Kan fås utan bröd");
  // Kryssar man Inga av de 14 släcks allergenerna, och tvärtom.
  await page.locator("#new-dish-name").fill("Kaffe");
  await page.getByRole("checkbox", { name: /^Mjölk/ }).check();
  await page.getByRole("checkbox", { name: "Inga av de 14 allergenerna" }).check();
  await expect(page.getByRole("checkbox", { name: /^Mjölk/ })).not.toBeChecked();
  await page.getByRole("button", { name: "Lägg till rätten" }).click();
  await expect(dish("Kaffe")).toContainText("Inga av de 14 allergenerna");
  // Samma namn under samma rubrik finns redan. Rubriken föreslås från dem som finns.
  await page.locator("#new-dish-name").fill("räksmörgås");
  await page.locator("#new-dish-heading").fill("Lunch");
  await page.getByRole("checkbox", { name: /^Fisk/ }).check();
  await page.getByRole("button", { name: "Lägg till rätten" }).click();
  await expect(main.getByRole("alert")).toHaveText("Det finns redan en rätt med det namnet under samma rubrik.");
  await expect(page.getByText("Rätter: 2. Listan är inte kontrollerad än.")).toBeVisible();

  // Inte kontrollerad: det syns på översikten, och guiden och kravlistan säger samma sak.
  await page.goto("/overview");
  await expect(page.getByRole("region", { name: "Gör det här först" })).toContainText("Kontrollera allergenlistan");
  await page.goto("/guide/egenkontroll");
  await expect(page.getByText("Appen ser att allergenlistan är kontrollerad och stämmer med menyn.")).toHaveCount(0);
  await page.goto("/compliance/livsmedel");
  const req = page.locator("#livsmedel-allergener");
  await expect(req).toContainText("Allergener: Rätter: 2. Allergenlistan är inte kontrollerad.");
  await expect(req.getByText("Se över", { exact: true }).first()).toBeVisible();

  // Hela listan stämmer: dagen och vem som kontrollerade sparas.
  await page.goto("/allergens");
  const review = page.getByRole("region", { name: "Kontrollen" });
  await expect(review.getByText("Inte kontrollerad", { exact: true })).toBeVisible();
  await review.getByRole("button", { name: "Hela listan stämmer" }).click();
  await expect(review.getByRole("status")).toHaveText("Kontrollen är sparad.");
  await expect(review.getByText("Kontrollerad", { exact: true })).toBeVisible();
  await expect(review).toContainText(/Senast kontrollerad .+ av Bodil Bagare\./);
  await expect(page.getByText(/Rätter: 2\. Listan kontrollerades .+\. Nästa kontroll senast .+\./)).toBeVisible();
  await page.goto("/guide/egenkontroll");
  await expect(page.getByText("Appen ser att allergenlistan är kontrollerad och stämmer med menyn.")).toBeVisible();
  await page.goto("/compliance/livsmedel");
  await expect(req.getByText("I ordning", { exact: true }).first()).toBeVisible();
  await page.goto("/year");
  await expect(page.getByRole("region", { name: "Allergener", exact: true }).getByRole("link", { name: "Kontrollera allergenlistan" })).toBeVisible();

  // Utskriften till gästerna har rätterna i ord och QR-koden till samma lista i mobilen.
  await page.goto("/allergens");
  await page.getByRole("link", { name: "Lista till gästerna" }).click();
  const print = page.getByRole("article", { name: "Allergener i våra rätter" });
  await expect(print).toContainText("Säg alltid till om din allergi när du beställer.");
  await expect(print.getByRole("heading", { name: "Lunch" })).toBeVisible();
  await expect(print).toContainText("Gluten, kräftdjur och ägg");
  const address = new URL((await print.getByRole("img", { name: /\/a\// }).getAttribute("aria-label"))!).pathname;
  expect(address).toMatch(/^\/a\/[a-kmnp-z2-9]{12}$/);
  await expect(page.getByRole("button", { name: "Skriv ut" })).toBeVisible();
  // Kortet till köket: alla rätter mot alla 14 allergener, med Ja i ord.
  await page.goto("/allergens/card");
  const card = page.getByRole("article", { name: "Allergener: kort till köket" });
  await expect(card).toContainText("Är du osäker när en gäst frågar? Fråga köket. Gissa aldrig.");
  await expect(card.locator("thead th")).toHaveCount(15);
  await expect(card.getByRole("row", { name: /Räksmörgås/ }).getByRole("cell", { name: "Ja" })).toHaveCount(3);
  await expect(card.getByRole("row", { name: /Kaffe/ }).getByRole("cell", { name: "Ja" })).toHaveCount(0);

  // Gästen skannar koden: ingen inloggning, och inga namn på personer.
  const phone = await visitor(browser);
  await phone.goto(address);
  await expect(phone.getByRole("heading", { name: "Allergener", level: 1 })).toBeVisible();
  await expect(phone.getByRole("main")).toContainText(company);
  await expect(phone.getByRole("main")).toContainText("Säg alltid till om din allergi när du beställer.");
  await expect(phone.getByRole("main")).not.toContainText("Bodil Bagare");
  const item = (name: string) => phone.getByRole("listitem").filter({ hasText: name });
  await expect(item("Räksmörgås")).toContainText("Innehåller: Gluten, kräftdjur och ägg");
  await expect(item("Räksmörgås")).toContainText("Kan fås utan bröd");
  // Gästen trycker på det hen inte tål: det står i ord vilka rätter som innehåller det.
  await phone.getByRole("button", { name: "Ägg", exact: true }).click();
  await expect(phone.getByRole("status")).toHaveText("Du har valt: Ägg");
  await expect(item("Räksmörgås")).toContainText("Innehåller det du inte tål");
  await expect(item("Kaffe")).toContainText("Innehåller inget av det du har valt");
  await phone.getByRole("button", { name: "Rensa valen" }).click();
  await expect(item("Räksmörgås")).not.toContainText("Innehåller det du inte tål");

  // Menyn ändras: listan ska kontrolleras igen, och guiden ser det.
  await page.goto("/allergens");
  await page.getByRole("link", { name: "Ändra Räksmörgås" }).click();
  await expect(page.getByRole("heading", { name: "Räksmörgås", level: 1 })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /^Kräftdjur/ })).toBeChecked();
  await page.getByRole("checkbox", { name: /^Fisk/ }).check();
  await main.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page).toHaveURL(/\/allergens$/);
  await expect(dish("Räksmörgås")).toContainText("Gluten, kräftdjur, ägg och fisk");
  await expect(review.getByText("Menyn har ändrats", { exact: true })).toBeVisible();
  await expect(page.getByText(/Rätter: 2\. Menyn har ändrats sedan listan kontrollerades\. Kontrollera den senast .+\./)).toBeVisible();
  await page.goto("/overview");
  await expect(page.getByRole("region", { name: "Gör det här först" })).toContainText("Kontrollera allergenlistan: menyn har ändrats");
  // Gästens sida visar ändringen direkt.
  await phone.reload();
  await expect(item("Räksmörgås")).toContainText("Innehåller: Gluten, kräftdjur, ägg och fisk");

  // En rätt som inte serveras längre tas bort. Allt står i ändringsloggen, med allergenerna i ord.
  await page.goto("/allergens");
  await page.getByRole("link", { name: "Ändra Kaffe" }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Ta bort rätten" }).click();
  await expect(page).toHaveURL(/\/allergens$/);
  await expect(dish("Kaffe")).toHaveCount(0);
  await review.getByRole("button", { name: "Hela listan stämmer" }).click();
  await expect(review.getByText("Kontrollerad", { exact: true })).toBeVisible();
  await page.goto("/log");
  for (const text of ["Lade till rätten Räksmörgås i allergenlistan", "Ändrade rätten Räksmörgås i allergenlistan", "Tog bort rätten Kaffe ur allergenlistan", "Kontrollerade allergenlistan: hela listan stämmer"]) await expect(page.getByText(text, { exact: true }).first()).toBeVisible();

  // En avstängd modul syns inte, och dess sidor finns inte, inte heller gästernas.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Allergener" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Allergener" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Allergener", exact: true })).toHaveCount(0);
  for (const path of ["/allergens", "/allergens/print", "/allergens/card"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  }
  expect((await phone.goto(address))?.status()).toBe(404);
  // Slås den på igen fungerar samma kod, så att en uppsatt skylt inte behöver bytas.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Allergener" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Allergener" })).toBeVisible();
  await phone.goto(address);
  await expect(item("Räksmörgås")).toBeVisible();
  expect((await phone.goto("/a/abcdefghjkmn"))?.status()).toBe(404);
  await phone.context().close();
});
