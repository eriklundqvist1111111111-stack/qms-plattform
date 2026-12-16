import { expect, test, type Browser, type Page } from "@playwright/test";
import { nav, newCompany, unique } from "./helpers";

// Rapportens sorter (docs/avvikelser.md): i en förskola väljer den som rapporterar vad det gäller. Ett barns
// olycka har inga bilder, anmäls inte till Arbetsmiljöverket, och har en lista över det som ska göras
// efteråt, som ska vara avbockad innan ärendet stängs. Spärren mot barns namn finns också i det som skrivs
// när ärendet åtgärdas och i handlingsplanen. Testet lägger upp en egen förskola.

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

test("en barnolycka: sorten väljs i rapporten, och Att göra ska vara avbockat innan ärendet stängs", async ({ page, browser }) => {
  const company = unique(page, "Förskolan Sort");
  await newCompany(page, { company, admin: "Rut Rektor", pack: "Förskola" });
  const main = page.getByRole("main");
  await page.goto("/settings/places");
  await page.getByLabel("Platsens namn").fill("Gården");
  await page.getByRole("button", { name: "Lägg till platsen" }).click();
  await expect(main.getByRole("textbox", { name: "Byt namn: Gården" })).toBeVisible();
  const address = await qrAddress(page, "Gården");
  const code = address.split("/").pop()!;

  // Via QR-koden: sorten måste väljas. Ett barns olycka har inga bilder.
  const phone = await visitor(browser);
  await phone.goto(`/r/${code}`);
  const form = phone.getByRole("main");
  await expect(form.getByRole("group", { name: "Vad gäller det?" }).getByRole("radio")).toHaveCount(4);
  await phone.getByLabel("Vad har hänt?").fill("Kalle ramlade från gungan och fick en bula.");
  await phone.getByRole("button", { name: "Skicka" }).click();
  await expect(form.getByRole("alert")).toHaveText("Välj vad det gäller.");
  await form.getByText("Något är trasigt eller farligt", { exact: true }).click();
  await expect(form.getByRole("note")).toHaveText("Ta gärna en bild, men inte på barn.");
  await expect(form.getByText("Bilder", { exact: true })).toBeVisible();
  await form.getByText("Ett barn har skadat sig", { exact: true }).click();
  await expect(form.getByRole("note")).toHaveText("Skriv inte barnets namn. Det fylls i med penna på utskriften.");
  await expect(form.getByText("Bilder", { exact: true })).toHaveCount(0);
  await form.getByRole("button", { name: "Byt till barn A" }).click();
  await expect(phone.getByLabel("Vad har hänt?")).toHaveValue("Barn A ramlade från gungan och fick en bula.");
  await phone.getByLabel("Ditt namn").fill("Kim Kollega");
  await phone.getByRole("button", { name: "Skicka" }).click();
  await expect(form.getByRole("status")).toContainText("Tack! Rapporten är skickad.");
  // En sort som inte finns i paketet tas inte emot.
  expect((await phone.request.post("/api/report", { multipart: { code, text: "Något hände.", sort: "hittepa" } })).status()).toBe(400);
  await phone.context().close();

  // Ärendet har sorten, en lista över det som ska göras, och ingen fråga om Arbetsmiljöverket.
  await nav(page).getByRole("link", { name: /^Avvikelser/ }).click();
  await expect(main.getByRole("row").filter({ hasText: "Barn A ramlade från gungan" })).toContainText("Barnolycka");
  await main.getByRole("link", { name: "Barn A ramlade från gungan och fick en bula." }).click();
  await expect(page.getByRole("region", { name: "Rapporten" })).toContainText("Barnolycka");
  await expect(page.getByRole("region", { name: "Arbetsmiljöverket" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Skriv ut" })).toBeVisible();
  const todo = page.getByRole("region", { name: "Att göra" });
  await expect(todo).toContainText("Att göra: 0 av 3");
  await expect(todo).toContainText("Samma dag, även om skadan var liten.");
  await todo.getByLabel("Vårdnadshavarna har fått veta").check();
  await expect(todo).toContainText("Att göra: 1 av 3");

  // Spärren mot barns namn finns också när ärendet åtgärdas.
  await page.getByRole("button", { name: "Ta hand om" }).click();
  const fix = page.getByRole("region", { name: "Lämna till kontroll" });
  await fix.getByLabel("Varför hände det?").fill("Gungan var hal efter regnet.");
  await fix.getByLabel("Vad gjordes?").fill("Vi tröstade Kalle och kylde bulan.");
  await fix.getByRole("button", { name: "Byt till barn A" }).click();
  await expect(fix.getByLabel("Vad gjordes?")).toHaveValue("Vi tröstade barn A och kylde bulan.");
  await fix.getByRole("button", { name: "Lämna till kontroll" }).click();

  // Ärendet går inte att stänga förrän allt under Att göra är avbockat.
  const close = page.getByRole("region", { name: "Kontrollera och stäng" });
  await close.getByRole("button", { name: "Stäng ärendet" }).click();
  await expect(close.getByRole("alert")).toHaveText("Bocka av allt under Att göra innan ärendet stängs.");
  await todo.getByLabel("Utskriven och inlåst").check();
  await expect(todo).toContainText("Att göra: 2 av 3");
  await todo.getByLabel("Anmäld till försäkringsbolaget").check();
  await expect(todo).toContainText("Att göra: 3 av 3");
  await close.getByRole("button", { name: "Stäng ärendet" }).click();
  await expect(page.getByRole("region", { name: "Läge" })).toContainText("Klar");

  // I appen: en personalolycka har bilder, och ska bedömas för Arbetsmiljöverket.
  await page.goto("/reports/new");
  await main.getByText("Jag eller en kollega har skadat sig", { exact: true }).click();
  await expect(main.getByText("Bilder", { exact: true })).toBeVisible();
  await page.getByLabel("Vad har hänt?").fill("Halkade i hallen och slog i knät.");
  await page.getByRole("button", { name: "Lägg in ärendet" }).click();
  await expect(page.getByRole("region", { name: "Rapporten" })).toContainText("Personalolycka");
  await expect(page.getByRole("region", { name: "Arbetsmiljöverket" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Att göra" })).toContainText("Att göra: 0 av 2");
  await expect(page.getByRole("button", { name: "Skriv ut" })).toHaveCount(0);
  // Ärendet tas om hand, så att det inte står som nytt i andra testers påminnelser.
  await page.getByRole("button", { name: "Ta hand om" }).click();
  await expect(page.getByRole("region", { name: "Läge" })).toContainText("Pågår");

  // Handlingsplanen: en åtgärd med ett barns namn ger samma varning.
  await page.goto("/plan");
  await main.getByText("Lägg till en åtgärd").click();
  await page.getByLabel("Vad ska göras?").fill("Prata med Kalle om gungan");
  await main.getByRole("button", { name: "Byt till barn A" }).click();
  await expect(page.getByLabel("Vad ska göras?")).toHaveValue("Prata med barn A om gungan");
});
