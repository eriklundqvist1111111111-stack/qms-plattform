import { expect, test, type Browser, type Page } from "@playwright/test";
import { addMonths, todayIso } from "../src/core/dates";
import { nav, openDemo } from "./helpers";

const items = (page: Page) => page.getByRole("main").getByRole("listitem");
const answer = (page: Page, item: string, text: string) => page.getByRole("group", { name: item }).getByText(text, { exact: true }).click();

/** En bild ritad i webbläsaren, som en bild från mobilens kamera. */
async function photo(page: Page): Promise<Buffer> {
  const data = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 2000;
    c.height = 1500;
    const g = c.getContext("2d")!;
    g.fillStyle = "rgb(120,60,40)";
    g.fillRect(0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1]!;
  });
  return Buffer.from(data, "base64");
}

/** Adressen i platsens QR-kod, läst från skylten. */
async function qrAddress(page: Page, place: string): Promise<string> {
  await page.goto("/settings/places");
  const row = page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("textbox", { name: `Byt namn: ${place}` }) });
  await row.getByRole("link", { name: "Skylt att skriva ut" }).click();
  await expect(page.getByRole("heading", { name: place, level: 2 })).toBeVisible();
  return new URL((await page.getByRole("img", { name: /\/p\// }).getAttribute("aria-label"))!).pathname;
}

async function visitor(browser: Browser): Promise<Page> {
  return (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();
}

test("gör en kontroll i appen: en brist blir en avvikelse med bild, och protokollet går att öppna", async ({ page }) => {
  await openDemo(page);
  // Översikten visar kontrollerna, den som ska göras först överst.
  const section = page.getByRole("region", { name: "Kontroller" });
  await expect(section.locator("tbody tr")).toHaveCount(3);
  await expect(section.locator("tbody tr").first()).toContainText("Veckokontroll av truckarna");
  await nav(page).getByRole("link", { name: "Kontroller" }).click();
  await expect(page.getByRole("heading", { name: "Kontroller", level: 1 })).toBeVisible();
  await expect(page.getByText("3 checklistor. 0 är försenade och 1 ska göras inom 30 dagar.")).toBeVisible();
  await expect(items(page)).toHaveCount(3);
  await expect(items(page).first()).toContainText("Veckokontroll av truckarna");
  await expect(items(page).first()).toContainText("Inom 2 dagar");
  await expect(items(page).first()).toContainText("Varje vecka · Johan Berg · Lagret");

  const list = items(page).filter({ hasText: "Kontroll av lyftredskap" });
  await list.getByRole("link", { name: "Gör kontrollen" }).click();
  await expect(page.getByRole("heading", { name: "Kontroll av lyftredskap", level: 1 })).toBeVisible();
  // Alla punkter ska ha ett svar.
  await page.getByRole("button", { name: "Spara kontrollen" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Svara på alla punkter. 3 saknas.");
  await answer(page, "Stroppar och kättingar är hela", "OK");
  await answer(page, "Märkningen med maxlast går att läsa", "Brist");
  await answer(page, "Krokarnas spärrar fungerar", "Gäller inte");
  const issue = page.getByRole("group", { name: "Märkningen med maxlast går att läsa" });
  await issue.getByLabel("Vad är fel?").fill("Etiketten är bortnött på två stroppar");
  await issue.locator("input[type=file]").setInputFiles({ name: "bild.jpg", mimeType: "image/jpeg", buffer: await photo(page) });
  await expect(issue.getByRole("button", { name: "Ta bort bilden 1" })).toBeVisible();
  await page.getByLabel("Övrigt").fill("Två stroppar tagna ur bruk.");
  await page.getByRole("button", { name: "Spara kontrollen" }).click();

  // Protokollet: varje punkt med svar, och vad bristen blev.
  await expect(page).toHaveURL(/\/checks\/runs\//);
  const protocol = page.getByRole("region", { name: "Protokoll" });
  await expect(protocol).toContainText("Protokoll: Kontroll av lyftredskap");
  await expect(protocol).toContainText("av Anna Ek");
  await expect(protocol).toContainText("1 OK, 1 brist, 1 gäller inte");
  await expect(protocol.locator("tbody tr")).toHaveCount(3);
  await expect(protocol.locator("tbody tr").nth(1)).toContainText("Etiketten är bortnött på två stroppar");
  await expect(protocol).toContainText("Två stroppar tagna ur bruk.");
  await expect(page.getByRole("button", { name: "Skriv ut" })).toBeVisible();
  const followUp = protocol.getByRole("link", { name: /^Följs upp: Ärende \d+$/ });
  const number = Number(/Ärende (\d+)/.exec((await followUp.textContent())!)![1]);

  try {
    // Bristen är ett vanligt ärende bland avvikelserna, med bilden.
    await followUp.click();
    await expect(page.getByRole("heading", { name: `Ärende ${number}`, level: 1 })).toBeVisible();
    const report = page.getByRole("region", { name: "Rapporten" });
    await expect(report).toContainText("Brist vid kontrollen Kontroll av lyftredskap: Märkningen med maxlast går att läsa. Etiketten är bortnött på två stroppar");
    await expect(report).toContainText("Anna Ek");
    await expect(report.getByRole("img", { name: "Bild 1 till ärendet" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Läget" })).toContainText("Ny");

    // Checklistan: nästa gång räknas från i dag, och protokollet finns i historiken.
    await page.goto("/checks");
    await items(page).filter({ hasText: "Kontroll av lyftredskap" }).getByRole("link", { name: "Kontroll av lyftredskap" }).click();
    const next = page.getByRole("region", { name: "Nästa gång" });
    await expect(next).toContainText(addMonths(todayIso(), 12));
    await expect(next).toContainText(`Gjordes senast ${todayIso()}`);
    const history = page.getByRole("region", { name: "Protokoll" }).getByRole("listitem");
    await expect(history).toHaveCount(1);
    await expect(history.first()).toContainText("Anna Ek");
    await expect(history.first()).toContainText("1 OK, 1 brist, 1 gäller inte");
    await history.first().getByRole("link", { name: "Öppna protokollet" }).click();
    await expect(page).toHaveURL(/\/checks\/runs\//);

    // Ändringsloggen har hela protokollet i en rad.
    await page.goto("/log");
    const log = page.getByRole("main").getByRole("listitem");
    await expect(log.filter({ hasText: "Gjorde kontrollen Kontroll av lyftredskap" })).toContainText("1 OK, 1 brist, 1 gäller inte: Märkningen med maxlast går att läsa (Etiketten är bortnött på två stroppar)");
    await expect(log.filter({ hasText: `Rapporterade ärende ${number}` })).toBeVisible();
  } finally {
    // Städar ärendet, så att avvikelsernas tester ser samma demo som förut.
    await page.goto("/reports?status=new");
    await page.getByRole("main").locator("tbody tr").filter({ hasText: `Ärende ${number}` }).getByRole("link").click();
    await page.getByText("Ta bort ärendet").first().click();
    await page.getByLabel("Ja, ta bort ärendet").check();
    await page.getByRole("button", { name: "Ta bort ärendet" }).click();
    await expect(page).toHaveURL(/\/reports$/);
  }

  // Kontrollerna syns också i Året, under årets egna aktiviteter.
  await page.goto("/year");
  await expect(page.getByText("5 aktiviteter. 1 är försenade och 1 ska göras inom 30 dagar.")).toBeVisible();
  const inYear = page.getByRole("region", { name: "Kontroller" }).getByRole("listitem");
  await expect(inYear).toHaveCount(3);
  await inYear.filter({ hasText: "Skyddsrond i verkstaden" }).getByRole("link").click();
  await expect(page.getByRole("heading", { name: "Skyddsrond i verkstaden", level: 1 })).toBeVisible();
});

test("gör en kontroll via platsens QR-kod, utan inloggning", async ({ page, browser }) => {
  await openDemo(page);
  const lagret = await qrAddress(page, "Lagret");
  // Skylten säger båda sakerna som går att göra på platsen.
  await expect(page.getByText("Har något hänt? Rapportera här.")).toBeVisible();
  await expect(page.getByText("Dags för kontroll? Gör den här.")).toBeVisible();

  const phone = await visitor(browser);
  await phone.goto(lagret);
  await expect(phone.getByRole("heading", { name: "Lagret", level: 1 })).toBeVisible();
  await expect(phone.getByRole("link", { name: "Rapportera en avvikelse" })).toBeVisible();
  await phone.getByRole("link", { name: "Gör en kontroll" }).click();
  // En enda kontroll på platsen: rakt in i den.
  await expect(phone.getByRole("heading", { name: "Veckokontroll av truckarna", level: 1 })).toBeVisible();
  await expect(phone.getByText("Görs innan första körningen på måndagen.")).toBeVisible();
  const truck = ["Gafflarna är hela och utan sprickor", "Bromsen fungerar", "Signalhorn och belysning fungerar", "Inget läckage av olja eller batterisyra", "Laddplatsen är fri och städad"];
  for (const item of truck) await answer(phone, item, "OK");
  await phone.getByRole("button", { name: "Spara kontrollen" }).click();
  await expect(phone.locator("p[role=alert]")).toHaveText("Skriv ditt namn.");
  await phone.getByLabel("Ditt namn").fill("Kim på lagret");
  await phone.getByRole("button", { name: "Spara kontrollen" }).click();
  await expect(phone.getByRole("status")).toHaveText("Tack! Kontrollen är sparad.");
  // Besökaren kommer inte åt protokollen.
  await phone.goto("/checks");
  await expect(phone).toHaveURL(/\/login$/);

  // I appen: protokollet finns, och nästa gång är om en vecka.
  await page.goto("/checks");
  await items(page).filter({ hasText: "Veckokontroll av truckarna" }).getByRole("link", { name: "Veckokontroll av truckarna" }).click();
  const history = page.getByRole("region", { name: "Protokoll" }).getByRole("listitem");
  await expect(history).toHaveCount(2);
  await expect(history.first()).toContainText("Kim på lagret (via QR-kod)");
  await expect(history.first()).toContainText("Allt OK");
  await expect(page.getByText("Går att göra via QR-koden på Lagret")).toBeVisible();
  const id = page.url().split("/").pop()!;

  // En checklista som inte är upplagd för QR går inte att nå utan inloggning, inte heller med rätt adress.
  await page.goto("/checks");
  await items(page).filter({ hasText: "Skyddsrond i verkstaden" }).getByRole("link", { name: "Skyddsrond i verkstaden" }).click();
  const other = page.url().split("/").pop()!;
  const code = lagret.split("/").pop()!;
  expect((await phone.goto(`/k/${code}/${other}`))?.status()).toBe(404);
  expect((await phone.goto(`/k/${code}/${id}`))?.status()).toBe(200);
  expect((await phone.goto("/k/abcdefghjkmn"))?.status()).toBe(404);
  // Verkstaden har ingen kontroll via QR: koden där leder rakt till rapporten.
  const verkstaden = await qrAddress(page, "Verkstaden");
  await phone.goto(verkstaden);
  await expect(phone).toHaveURL(/\/r\/[a-z2-9]{12}$/);
  await phone.context().close();
});

test("checklistor: lägg upp, ändra och stäng av, och vad rollerna får göra", async ({ page }) => {
  await openDemo(page);
  await page.goto("/checks");
  await page.getByRole("link", { name: "Ny checklista" }).click();
  const name = `Provkontroll ${Date.now() % 100_000}`;
  await page.getByLabel("Vad ska kontrolleras").fill("Skyddsrond i verkstaden");
  await page.getByLabel("Punkter att kontrollera").fill("Golvet är rent\n\nLamporna lyser\ngolvet är rent");
  await page.getByLabel("Hur ofta").selectOption({ label: "Varannan vecka" });
  await page.getByLabel("Nästa gång").fill(addMonths(todayIso(), 6));
  await page.getByLabel(/Går att göra via platsens QR-kod/).check();
  await page.getByRole("button", { name: "Lägg upp checklistan" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Välj en plats för att kontrollen ska gå att göra via QR-koden.");
  await page.getByLabel(/Går att göra via platsens QR-kod/).uncheck();
  await page.getByRole("button", { name: "Lägg upp checklistan" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Det finns redan en checklista med det namnet.");
  await page.getByLabel("Vad ska kontrolleras").fill(name);
  await page.getByLabel("Ansvarig").selectOption({ label: "Lena Holm" });
  await page.getByRole("button", { name: "Lägg upp checklistan" }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  const details = page.getByRole("region", { name: "Uppgifter" });
  await expect(details).toContainText("Varannan vecka");
  await expect(details).toContainText("Lena Holm");
  // Tomma rader och dubbletter är borta.
  await expect(details.locator("ol li")).toHaveText(["Golvet är rent", "Lamporna lyser"]);
  await expect(page.getByRole("region", { name: "Protokoll" })).toContainText("Kontrollen är inte gjord än.");
  const url = page.url();

  // Ändra punkterna.
  await page.getByText("Ändra checklistan").click();
  await details.getByLabel("Punkter att kontrollera").fill("Golvet är rent\nLamporna lyser\nDörren går att låsa");
  await details.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(details.getByRole("status")).toHaveText("Sparat.");
  await expect(details.locator("ol li")).toHaveCount(3);
  await page.goto("/checks");
  await expect(page.getByText("4 checklistor. 0 är försenade och 1 ska göras inom 30 dagar.")).toBeVisible();

  // Personalen gör kontroller men lägger inte upp eller ändrar checklistor.
  await openDemo(page, "staff");
  await page.goto("/checks");
  await expect(page.getByRole("link", { name: "Ny checklista" })).toHaveCount(0);
  await expect(items(page).first().getByRole("link", { name: "Gör kontrollen" })).toBeVisible();
  await page.goto(url);
  await expect(page.getByText("Ändra checklistan")).toHaveCount(0);
  await expect(page.getByText("Stäng av checklistan")).toHaveCount(0);
  await page.goto("/checks/new");
  await expect(page).toHaveURL(/\/overview$/);
  // Läsaren ser allt men gör inga kontroller.
  await openDemo(page, "reader");
  await page.goto("/checks");
  await expect(items(page)).toHaveCount(4);
  await expect(page.getByRole("link", { name: "Gör kontrollen" })).toHaveCount(0);
  await page.goto(`${url}/run`);
  await expect(page).toHaveURL(/\/overview$/);

  // En avstängd checklista påminner inte och går inte att göra, men finns kvar.
  await openDemo(page);
  await page.goto(url);
  await page.getByRole("button", { name: "Stäng av checklistan" }).click();
  await expect(page.getByRole("region", { name: "Nästa gång" })).toContainText("Avstängd");
  await expect(page.getByRole("link", { name: "Gör kontrollen" })).toHaveCount(0);
  expect((await page.goto(`${url}/run`))?.status()).toBe(404);
  await page.goto("/checks");
  await expect(items(page)).toHaveCount(3);
  await page.goto("/log");
  const log = page.getByRole("main").getByRole("listitem");
  await expect(log.filter({ hasText: `Stängde av checklistan ${name}` })).toBeVisible();
  await expect(log.filter({ hasText: `Ändrade checklistan ${name}` })).toContainText("Dörren går att låsa");
});

test("kontrollerna går att stänga av för sig, och QR-koden följer med", async ({ page, browser }) => {
  await openDemo(page);
  const lagret = await qrAddress(page, "Lagret");
  const phone = await visitor(browser);
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Kontroller och ronder" }).click();
  try {
    await expect(nav(page).getByRole("link", { name: "Kontroller" })).toHaveCount(0);
    for (const path of ["/checks", "/checks/new"]) expect((await page.goto(path))?.status(), path).toBe(404);
    // QR-koden i lagret har inte kontrollen kvar: bara rapporten och trucken som står där. Samma skylt,
    // ingen ny kod.
    await phone.goto(lagret);
    await expect(phone.getByRole("link", { name: "Rapportera en avvikelse" })).toBeVisible();
    await expect(phone.getByRole("link", { name: "Se om utrustningen får användas" })).toBeVisible();
    await expect(phone.getByRole("link", { name: "Gör en kontroll" })).toHaveCount(0);
    expect((await phone.goto(lagret.replace("/p/", "/k/")))?.status()).toBe(404);
    await page.goto("/overview");
    await expect(page.getByRole("region", { name: "Kontroller" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Öppna avvikelser" })).toBeVisible();
    await page.goto("/year");
    await expect(page.getByRole("region", { name: "Kontroller" })).toHaveCount(0);
  } finally {
    await page.goto("/settings/modules");
    const off = page.getByRole("switch", { name: "Slå på Kontroller och ronder" });
    if (await off.count()) await off.click();
    await expect(nav(page).getByRole("link", { name: "Kontroller" })).toBeVisible();
  }
  await phone.context().close();
  await page.goto("/checks");
  await expect(items(page)).toHaveCount(3);
});
