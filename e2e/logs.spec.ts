import { expect, test, type Browser, type Page } from "@playwright/test";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Loggar (docs/loggar.md): mätpunkter med gränser, mätvärden i appen och via platsens QR-kod utan
// inloggning, och åtgärden när ett värde är utanför gränsen. Det första testet lägger upp ett eget företag,
// så att demon inte ändras.

/** Adressen i platsens QR-kod, läst från skylten. */
async function qrAddress(page: Page, place: string): Promise<string> {
  await page.goto("/settings/places");
  const row = page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("textbox", { name: `Byt namn: ${place}` }) });
  await row.getByRole("link", { name: "Skylt att skriva ut" }).click();
  await expect(page.getByRole("heading", { name: place, level: 2 })).toBeVisible();
  const url = (await page.getByRole("img", { name: /\/p\// }).getAttribute("aria-label"))!;
  return new URL(url).pathname;
}

/** En besökare utan inloggning, i en egen webbläsare med mobilens storlek. */
async function visitor(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  return ctx.newPage();
}

test("loggarna: mätpunkter, mätvärden i appen och via QR-koden, och åtgärden när ett värde är utanför gränsen", async ({ page, browser }) => {
  const company = unique(page, "Loggföretaget");
  await newCompany(page, { company, admin: "Maja Mät" });
  const main = page.getByRole("main");
  // Modulen är inte med från början i paketet Allmänt företag: den slås på under Inställningar.
  await expect(nav(page).getByRole("link", { name: "Loggar", exact: true })).toHaveCount(0);
  await page.goto("/logs");
  await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Loggar" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Loggar" })).toBeVisible();
  await page.goto("/settings/places");
  await page.getByLabel("Platsens namn").fill("Köket");
  await page.getByRole("button", { name: "Lägg till platsen" }).click();
  await expect(main.getByRole("textbox", { name: "Byt namn: Köket" })).toBeVisible();
  const address = await qrAddress(page, "Köket");
  const code = address.split("/").pop()!;
  const phone = await visitor(browser);
  // Utan mätpunkter på platsen finns inget att logga där: koden går rakt till avvikelsen.
  await phone.goto(address);
  await expect(phone).toHaveURL(new RegExp(`/r/${code}$`));

  await nav(page).getByRole("link", { name: "Loggar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Loggar", level: 1 })).toBeVisible();
  await expect(page.getByText("Inga mätpunkter är inlagda än.")).toBeVisible();
  const list = page.getByRole("region", { name: "Mätpunkter", exact: true });
  const row = (name: string) => list.getByRole("listitem").filter({ hasText: name });

  // En mätpunkt: sorten fyller i enheten. Gränsen ska vara ett tal, och lägsta får inte ligga över högsta.
  await page.locator("#new-point-name").fill("Kylrum 1");
  await page.locator("#new-point-kind").selectOption({ label: "Temperatur" });
  await expect(page.locator("#new-point-measure")).toHaveValue("°C");
  await page.locator("#new-point-max").fill("åtta");
  await page.getByRole("button", { name: "Lägg till mätpunkten" }).click();
  await expect(main.getByRole("alert")).toHaveText("Gränsen ska vara ett tal, till exempel 8 eller 4,5.");
  await page.locator("#new-point-min").fill("9");
  await page.locator("#new-point-max").fill("8");
  await page.getByRole("button", { name: "Lägg till mätpunkten" }).click();
  await expect(main.getByRole("alert")).toHaveText("Det lägsta värdet får inte vara högre än det högsta.");
  await page.locator("#new-point-min").fill("");
  await page.locator("#new-point-place").selectOption({ label: "Köket" });
  await page.getByRole("button", { name: "Lägg till mätpunkten" }).click();
  await expect(row("Kylrum 1")).toContainText("Inte mätt än");
  await expect(row("Kylrum 1")).toContainText("Högst 8 °C · Varje dag");
  await expect(row("Kylrum 1")).toContainText("Köket");
  await expect(row("Kylrum 1")).toContainText("Inget värde är loggat än.");
  // Samma namn kan inte finnas två gånger.
  await page.locator("#new-point-name").fill("kylrum 1");
  await page.getByRole("button", { name: "Lägg till mätpunkten" }).click();
  await expect(main.getByRole("alert")).toHaveText("Det finns redan en mätpunkt med det namnet.");
  // En frys, med minusgrader och en gång i veckan.
  await page.locator("#new-point-name").fill("Frysen");
  await page.locator("#new-point-kind").selectOption({ label: "Temperatur" });
  await page.locator("#new-point-max").fill("-18");
  await page.locator("#new-point-every").selectOption({ label: "Varje vecka" });
  await page.locator("#new-point-place").selectOption({ label: "Köket" });
  await page.getByRole("button", { name: "Lägg till mätpunkten" }).click();
  await expect(row("Frysen")).toContainText("Högst −18 °C · Varje vecka");
  await expect(page.getByText("Mätpunkter: 2. Utanför gränsen: 0. Dags att mäta: 2.")).toBeVisible();

  // Översikten säger att det finns värden att logga, utan att det brådskar.
  await page.goto("/overview");
  const todo = page.getByRole("region", { name: "Gör det här först" });
  await expect(todo).toContainText("Mätvärden att logga: 2");
  await expect(nav(page).getByRole("link", { name: /^Loggar/ })).toHaveText("Loggar");

  // Logga i appen: alla mätpunkter i ett formulär, och det som hoppas över sparas inte.
  await todo.getByRole("link", { name: /Mätvärden att logga/ }).click();
  await expect(page.getByRole("heading", { name: "Logga mätvärden", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Spara mätvärdena" }).click();
  await expect(main.getByRole("alert")).toHaveText("Fyll i minst ett värde.");
  await page.getByLabel("Kylrum 1 (°C)").fill("4,5");
  await page.getByRole("button", { name: "Spara mätvärdena" }).click();
  await expect(main.getByRole("status")).toContainText("Sparade mätvärden: 1.");
  await page.goto("/logs");
  await expect(row("Kylrum 1")).toContainText("I ordning");
  await expect(row("Kylrum 1")).toContainText(/Senast 4,5 °C, \d{4}-\d\d-\d\d \d\d:\d\d\./);
  await expect(row("Frysen")).toContainText("Inte mätt än");

  // Via platsens QR-kod, utan inloggning: nu finns det två saker att göra på platsen.
  await phone.goto(address);
  await phone.getByRole("link", { name: "Logga ett mätvärde" }).click();
  await expect(phone).toHaveURL(new RegExp(`/m/${code}$`));
  await expect(phone.getByRole("heading", { name: "Logga på Köket", level: 1 })).toBeVisible();
  // Sidan visar gränsen och det senaste värdet, men inga namn.
  await expect(phone.getByRole("main")).toContainText("Högst 8 °C · Senast 4,5 °C");
  await expect(phone.getByRole("main")).not.toContainText("Maja Mät");
  // Utanför gränsen syns direkt, och då måste man säga vad man gjorde.
  await phone.getByLabel("Kylrum 1 (°C)").fill("9,5");
  await expect(phone.getByRole("main").getByRole("alert")).toHaveText("Utanför gränsen (högst 8 °C). Välj vad du gjorde.");
  await phone.getByLabel("Frysen (°C)").fill("-20");
  await phone.getByRole("button", { name: "Spara mätvärdena" }).click();
  await expect(phone.getByRole("main").getByRole("alert").last()).toHaveText("Skriv ditt namn, minst två tecken.");
  await phone.getByLabel("Ditt namn").fill("Kim Kock");
  await phone.getByRole("button", { name: "Spara mätvärdena" }).click();
  await expect(phone.getByRole("main").getByRole("alert").last()).toHaveText("Värdet är utanför gränsen. Välj vad du gjorde.");
  // Det som är skrivet står kvar efter felet.
  await expect(phone.getByLabel("Frysen (°C)")).toHaveValue("-20");
  await phone.getByLabel("Vad gjorde du?").selectOption({ label: "Mäter igen snart" });
  await phone.getByLabel("Anteckning (frivilligt)").fill("Dörren hade stått öppen.");
  await phone.getByRole("button", { name: "Spara mätvärdena" }).click();
  const thanks = phone.getByRole("main").getByRole("status");
  await expect(thanks).toContainText("Sparade mätvärden: 2.");
  await expect(thanks).toContainText("Utanför gränsen: 1. Den ansvariga ser det i appen.");
  // Mobilen minns namnet till nästa gång.
  await phone.getByRole("button", { name: "Logga fler" }).click();
  await expect(phone.getByLabel("Ditt namn")).toHaveValue("Kim Kock");
  // Utan täckning sparas värdet i mobilen. Det som saknas upptäcks direkt, inte först när nätet är tillbaka.
  await phone.context().setOffline(true);
  await phone.getByLabel("Frysen (°C)").fill("-10");
  await phone.getByRole("button", { name: "Spara mätvärdena" }).click();
  await expect(phone.getByRole("main").getByRole("alert").last()).toHaveText("Värdet är utanför gränsen. Välj vad du gjorde.");
  await phone.getByLabel("Frysen (°C)").fill("-21");
  await phone.getByRole("button", { name: "Spara mätvärdena" }).click();
  await expect(phone.getByRole("main").getByRole("status")).toContainText("Sparat i mobilen.");
  await expect(phone.getByRole("main").getByRole("status")).toContainText("Mätvärdena skickas av sig själva när det finns täckning.");
  // Det går att logga fler, och formuläret säger vad som väntar.
  await phone.getByRole("button", { name: "Logga fler" }).click();
  await expect(phone.getByRole("note")).toHaveText("Mätvärden som väntar i mobilen: 1. De skickas när det finns täckning.");
  await page.goto("/logs");
  await expect(row("Frysen")).toContainText("Senast −20 °C");
  // Nätet kommer tillbaka: kön skickas av sig själv, och värdet sparas en gång.
  await phone.context().setOffline(false);
  await expect(phone.getByRole("note")).toHaveCount(0);
  await phone.reload();
  await expect(phone.getByRole("note")).toHaveCount(0);
  await page.goto("/logs");
  await expect(row("Frysen")).toContainText("Senast −21 °C");
  await row("Frysen").getByRole("link", { name: "Frysen" }).click();
  await expect(page.getByRole("region", { name: "Loggen" }).locator("tbody tr")).toHaveCount(2);
  await expect(page.getByRole("region", { name: "Loggen" }).locator("tbody tr").first()).toContainText("via QR-koden");

  // I appen brådskar mätpunkten: överst på översikten, med en siffra i menyn. Åtgärden står inte två gånger där.
  await page.goto("/overview");
  await expect(todo.getByRole("listitem").first()).toContainText("Kylrum 1 är utanför gränsen");
  await expect(todo).toContainText("9,5 °C. Gränsen är högst 8 °C.");
  await expect(todo).not.toContainText("Kontrollera Kylrum 1");
  await expect(nav(page).getByRole("link", { name: /^Loggar/ })).toContainText("1 utanför gränsen");
  await todo.getByRole("link", { name: /Kylrum 1 är utanför gränsen/ }).click();
  await expect(page.getByRole("heading", { name: "Kylrum 1", level: 1 })).toBeVisible();
  const pointUrl = page.url();
  await expect(main.getByText("Utanför gränsen", { exact: true }).first()).toBeVisible();
  const history = page.getByRole("region", { name: "Loggen" }).locator("tbody tr");
  await expect(history).toHaveCount(2);
  await expect(history.first()).toContainText("9,5 °C");
  await expect(history.first()).toContainText("Utanför gränsen");
  await expect(history.first()).toContainText("Mäter igen snart. Dörren hade stått öppen.");
  await expect(history.first()).toContainText("Kim Kock");
  await expect(history.first()).toContainText("via QR-koden");
  await expect(history.nth(1)).toContainText("Maja Mät");
  // Åtgärden finns i handlingsplanen, och brådskar.
  await page.getByRole("link", { name: "Öppen åtgärd i handlingsplanen: Kontrollera Kylrum 1" }).click();
  await expect(page).toHaveURL(/\/plan#a-/);
  const action = main.getByRole("listitem").filter({ hasText: "Kontrollera Kylrum 1" });
  await expect(action).toContainText(/9,5 °C den \d{4}-\d\d-\d\d\. Gränsen är högst 8 °C\. Mäter igen snart\./);

  // Nästa värde är inom gränsen: mätpunkten är i ordning, och åtgärden bockas av med värdet som kommentar.
  await page.goto(pointUrl);
  await page.getByLabel("Kylrum 1 (°C)").fill("6");
  await page.getByRole("button", { name: "Spara mätvärdena" }).click();
  await expect(main.getByRole("status")).toContainText("Sparade mätvärden: 1.");
  await page.goto(pointUrl);
  await expect(main.getByText("I ordning", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Öppen åtgärd i handlingsplanen/ })).toHaveCount(0);
  await expect(nav(page).getByRole("link", { name: /^Loggar/ })).toHaveText("Loggar");
  await page.goto("/plan?show=done");
  await expect(main.getByRole("listitem").filter({ hasText: "Kontrollera Kylrum 1" })).toContainText("Nästa mätning var inom gränsen: 6 °C.");

  // Den ansvariga tar bort ett värde som lagts in fel. Det står i ändringsloggen, men det gör inte varje mätvärde.
  await page.goto(pointUrl);
  await expect(history).toHaveCount(3);
  page.once("dialog", (d) => d.accept());
  await history.first().getByRole("button", { name: /^Ta bort värdet 6 °C från / }).click();
  await expect(history).toHaveCount(2);
  // Mätpunkten ändras: gränsen gäller från nästa värde, och de gamla behåller sitt läge.
  await page.locator("summary", { hasText: "Ändra mätpunkten" }).click();
  await page.locator("#edit-point-max").fill("10");
  await main.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(main.getByRole("status").filter({ hasText: "Sparat." })).toBeVisible();
  await page.goto(pointUrl);
  await expect(page.getByText("Högst 10 °C · Varje dag")).toBeVisible();
  await expect(history.first()).toContainText("Utanför gränsen");
  await page.goto("/log");
  for (const text of ["Lade till mätpunkten Kylrum 1", "Tog bort ett mätvärde från Kylrum 1", "Ändrade mätpunkten Kylrum 1"]) await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Loggade|mätvärde till/)).toHaveCount(0);

  // En mätpunkt som inte används längre försvinner ur listan och från QR-sidan, men loggen ligger kvar.
  await page.goto(pointUrl);
  await page.getByRole("button", { name: "Används inte längre" }).click();
  await expect(main.getByText("Används inte", { exact: true })).toBeVisible();
  await page.goto("/logs");
  await expect(row("Kylrum 1")).toHaveCount(0);
  await page.getByRole("link", { name: "Visa även de som inte används" }).click();
  await expect(row("Kylrum 1")).toContainText("Används inte");
  await phone.goto(`/m/${code}`);
  await expect(phone.getByLabel("Frysen (°C)")).toBeVisible();
  await expect(phone.getByLabel("Kylrum 1 (°C)")).toHaveCount(0);

  // En avstängd modul syns inte, och dess sidor finns inte, inte heller bakom QR-koden.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Loggar" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Loggar" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Loggar", exact: true })).toHaveCount(0);
  for (const path of ["/logs", "/logs/log", new URL(pointUrl).pathname]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  }
  expect((await phone.goto(`/m/${code}`))?.status()).toBe(404);
  expect((await phone.request.post("/api/log", { multipart: { code, name: "Kim Kock", clientId: "aaaaaaaa-0000-4000-8000-000000000000" } })).status()).toBe(404);
  await phone.goto(address);
  await expect(phone).toHaveURL(new RegExp(`/r/${code}$`));
  await phone.context().close();
});

test("demon har loggar som är i ordning, och rollerna styr vad som går att göra", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Loggar", exact: true }).click();
  await expect(page.getByText("Mätpunkter: 3. Utanför gränsen: 0. Dags att mäta: 0.")).toBeVisible();
  const list = page.getByRole("region", { name: "Mätpunkter", exact: true });
  await expect(list.getByRole("listitem")).toHaveCount(3);
  await expect(list.getByRole("listitem").filter({ hasText: "Luftfuktighet i lagret" })).toContainText("Högst 60 % · Varje vecka");
  await expect(nav(page).getByRole("link", { name: /^Loggar/ })).toHaveText("Loggar");
  // I loggen finns ett värde utanför gränsen, som rättades till.
  await list.getByRole("link", { name: "Luftfuktighet i lagret" }).click();
  const history = page.getByRole("region", { name: "Loggen" }).locator("tbody tr");
  await expect(history).toHaveCount(5);
  await expect(history.filter({ hasText: "64 %" })).toContainText("Rättade till det direkt. Porten hade stått öppen i regnet.");
  const pointUrl = page.url();
  // Utskriften: varje mätpunkt med gränsen och värdena de senaste trettio dagarna.
  await page.goto("/logs");
  await page.getByRole("link", { name: "Utskrift" }).click();
  const print = page.getByRole("article", { name: "Logg över mätvärden" });
  await expect(print).toContainText(/Lindqvist Mekaniska, Verkstaden\. De senaste 30 dagarna, utskrivet \d{4}-\d\d-\d\d\./);
  await expect(print.getByRole("heading", { level: 3 })).toHaveText(["Luftfuktighet i lagret", "Temperatur i lagret", "Tryckluft, kompressorn"]);
  const humidity = print.getByRole("region", { name: "Luftfuktighet i lagret" });
  await expect(humidity).toContainText("Lagret · Högst 60 % · Varje vecka");
  await expect(humidity.locator("tbody tr").filter({ hasText: "64 %" })).toContainText("Utanför gränsen");
  await expect(humidity.locator("tbody tr").filter({ hasText: "64 %" })).toContainText("Rättade till det direkt");
  await expect(page.getByRole("button", { name: "Skriv ut" })).toBeVisible();

  // Personalen loggar, men lägger inte till mätpunkter och tar inte bort värden.
  await openDemo(page, "staff");
  await page.goto("/logs");
  await expect(page.getByRole("link", { name: "Logga mätvärden" })).toBeVisible();
  await expect(page.getByText("+ Lägg till en mätpunkt")).toHaveCount(0);
  await page.goto(pointUrl);
  await expect(page.getByRole("button", { name: "Spara mätvärdena" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Ta bort värdet/ })).toHaveCount(0);
  await expect(page.locator("summary", { hasText: "Ändra mätpunkten" })).toHaveCount(0);

  // Läsaren ser loggen men loggar inget.
  await openDemo(page, "reader");
  await page.goto("/logs");
  await expect(list.getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("link", { name: "Logga mätvärden" })).toHaveCount(0);
  await page.goto(pointUrl);
  await expect(history).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Spara mätvärdena" })).toHaveCount(0);
  await page.goto("/logs/log");
  await expect(page).toHaveURL(/\/overview$/);
});
