import { expect, test, type Browser, type Page } from "@playwright/test";
import { demoLink, nav, openDemo } from "./helpers";

const rows = (page: Page) => page.getByRole("main").locator("tbody tr");

/** En bild ritad i webbläsaren, som en bild från mobilens kamera. */
async function photo(page: Page): Promise<Buffer> {
  const data = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 2400;
    c.height = 1800;
    const g = c.getContext("2d")!;
    g.fillStyle = "rgb(200,160,40)";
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
  const url = (await page.getByRole("img", { name: /\/p\// }).getAttribute("aria-label"))!;
  expect(url).toMatch(/\/p\/[a-z2-9]{12}$/);
  return new URL(url).pathname;
}

/** En besökare utan inloggning, i en egen webbläsare med mobilens storlek. */
async function visitor(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  return ctx.newPage();
}

test("rapportera via QR-kod utan inloggning, och följ ärendet i steg till klart", async ({ page, browser }) => {
  await openDemo(page);
  const address = await qrAddress(page, "Kontoret");
  await expect(page.getByText("Har något hänt? Rapportera här.")).toBeVisible();

  // Mobilen skannar koden: rakt till rapporten, utan inloggning.
  const phone = await visitor(browser);
  await phone.goto(address);
  await expect(phone).toHaveURL(/\/r\/[a-z2-9]{12}$/);
  await expect(phone.getByRole("heading", { name: "Rapportera en avvikelse", level: 1 })).toBeVisible();
  await expect(phone.getByText("Lindqvist Mekaniska · Kontoret")).toBeVisible();
  await phone.getByRole("button", { name: "Skicka" }).click();
  await expect(phone.locator("p[role=alert]")).toHaveText("Skriv vad som har hänt, minst tre tecken.");
  const text = `En pall står snett i ställaget ${Date.now() % 100_000}`;
  await phone.getByLabel("Vad har hänt?").fill(text);
  await phone.locator("input[type=file]").setInputFiles({ name: "bild.jpg", mimeType: "image/jpeg", buffer: await photo(phone) });
  await expect(phone.getByRole("button", { name: "Ta bort bilden 1" })).toBeVisible();
  await phone.getByLabel("Ditt namn").fill("Kim på kontoret");
  await phone.getByRole("button", { name: "Skicka" }).click();
  await expect(phone.getByRole("status")).toContainText("Tack! Rapporten är skickad.");
  const number = Number(/nummer (\d+)/.exec((await phone.getByRole("status").textContent())!)![1]);
  expect(number).toBeGreaterThan(5);
  // Besökaren kommer inte åt något annat.
  await phone.goto("/reports");
  await expect(phone).toHaveURL(/\/login$/);
  await phone.context().close();

  try {
    // Ärendet står överst bland de nya, och syns på översikten.
    await page.goto("/reports?status=new");
    await expect(rows(page).first()).toContainText(text);
    await expect(rows(page).first()).toContainText(`Ärende ${number}`);
    await expect(rows(page).first()).toContainText("Ny");
    await page.goto("/overview");
    await expect(page.getByRole("region", { name: "Öppna avvikelser" }).locator("tbody tr").first()).toContainText(text);
    await page.goto("/reports?status=new");
    await rows(page).first().getByRole("link").click();
    await expect(page.getByRole("heading", { name: `Ärende ${number}`, level: 1 })).toBeVisible();
    const report = page.getByRole("region", { name: "Rapporten" });
    await expect(report).toContainText("Kontoret");
    await expect(report).toContainText("Kim på kontoret");
    await expect(report).toContainText("Via QR-kod");
    // Bilden är förminskad i mobilen och visas bara för inloggade.
    const src = (await report.getByRole("img", { name: "Bild 1 till ärendet" }).getAttribute("src"))!;
    const image = await page.request.get(src);
    expect(image.headers()["content-type"]).toBe("image/jpeg");
    expect((await image.body()).length).toBeLessThan(400_000);
    const outside = await browser.newContext();
    expect((await outside.request.get(src)).url()).toMatch(/\/login$/);
    await outside.close();

    // Ta hand om: ärendet pågår, med en ansvarig.
    const state = page.getByRole("region", { name: "Läget" });
    await page.getByRole("region", { name: "Ta hand om ärendet" }).getByLabel("Ansvarig").selectOption({ label: "Lena Holm" });
    await page.getByRole("button", { name: "Ta hand om" }).click();
    await expect(state).toContainText("Pågår");
    await expect(state).toContainText("Lena Holm");

    // En åtgärd hamnar i handlingsplanen, med varifrån den kom.
    const actions = page.getByRole("region", { name: "Åtgärder i handlingsplanen" });
    await actions.getByText("+ Lägg till en åtgärd").click();
    await actions.getByLabel("Vad ska göras?").fill(`Märk upp ställaget ${number}`);
    await actions.getByLabel("Ansvarig").selectOption({ label: "Johan Berg" });
    await actions.getByRole("button", { name: "Lägg i handlingsplanen" }).click();
    await expect(actions.getByRole("listitem")).toContainText(`Märk upp ställaget ${number}`);
    await expect(actions.getByRole("listitem")).toContainText("Öppen");

    // Åtgärdat: grundorsak och vad som gjordes krävs först nu.
    const fix = page.getByRole("region", { name: "Lämna till kontroll" });
    await fix.getByLabel("Vad gjordes?").fill("Pallen är omställd.");
    await fix.getByRole("button", { name: "Lämna till kontroll" }).click();
    await expect(fix.getByLabel("Varför hände det?")).toBeFocused();
    await fix.getByLabel("Varför hände det?").fill("Pallen ställdes in med trucken för snabbt.");
    await fix.getByRole("button", { name: "Lämna till kontroll" }).click();
    await expect(state).toContainText("Väntar på kontroll");
    await expect(state).toContainText("Åtgärdat av Anna Ek");

    // Kontrollera och stäng.
    const close = page.getByRole("region", { name: "Kontrollera och stäng" });
    await close.getByLabel("Kontrollen").fill("Står rakt efter en vecka.");
    await close.getByRole("button", { name: "Stäng ärendet" }).click();
    await expect(state).toContainText("Klar");
    await expect(state).toContainText("Stängt av Anna Ek");
    await expect(page.getByRole("region", { name: "Åtgärdat" })).toContainText("Står rakt efter en vecka.");
    await page.goto("/reports?status=done");
    await expect(rows(page).filter({ hasText: text })).toContainText("Klar");

    // Allt står i ändringsloggen, steg för steg, och rapporten i den som rapporterades namn.
    await page.goto("/log");
    const log = page.getByRole("main").getByRole("listitem");
    await expect(log.filter({ hasText: `Stängde ärende ${number}` })).toContainText("Står rakt efter en vecka.");
    await expect(log.filter({ hasText: `Lämnade ärende ${number} till kontroll` })).toContainText("Pallen är omställd.");
    await expect(log.filter({ hasText: `Tog hand om ärende ${number}` })).toContainText("Lena Holm");
    await expect(log.filter({ hasText: `Rapporterade ärende ${number}` })).toContainText("Kim på kontoret (via QR-kod)");

    // Åtgärden finns i handlingsplanen, med modulen som källa.
    await page.goto("/plan");
    const planned = page.getByRole("main").getByRole("listitem").filter({ hasText: `Märk upp ställaget ${number}` });
    await expect(planned).toContainText("Avvikelser och rapporter");
    await expect(planned).toContainText(`Från ärende ${number}`);
  } finally {
    // Städar, så att testerna efter det här ser samma demo som förut. Ärendets åtgärd följer med ärendet.
    await page.goto("/reports?status=done");
    const mine = rows(page).filter({ hasText: text });
    if (!(await mine.count())) await page.goto("/reports");
    await rows(page).filter({ hasText: text }).getByRole("link").click();
    await page.getByText("Ta bort ärendet").first().click();
    await page.getByLabel("Ja, ta bort ärendet").check();
    await page.getByRole("button", { name: "Ta bort ärendet" }).click();
    await expect(page).toHaveURL(/\/reports$/);
  }
  await expect(rows(page)).toHaveCount(5);
  await page.goto("/plan");
  await expect(page.getByRole("main").getByRole("listitem").filter({ hasText: `Märk upp ställaget ${number}` })).toHaveCount(0);
});

test("ärendelistan, att rapportera i appen, och vad rollerna får göra", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Avvikelser" }).click();
  await expect(page.getByRole("heading", { name: "Avvikelser", level: 1 })).toBeVisible();
  await expect(page.getByText("5 öppna ärenden. 2 är nya och 1 väntar på kontroll.")).toBeVisible();
  await expect(rows(page)).toHaveCount(5);
  await expect(rows(page).first()).toContainText("Ny");
  await expect(rows(page).last()).toContainText("Väntar på kontroll");
  await page.getByRole("link", { name: /^Klara \(1\)$/ }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("Olja på golvet");

  // Ett ärende som är klart går att öppna igen.
  await rows(page).first().getByRole("link").click();
  await expect(page.getByRole("region", { name: "Åtgärdat" })).toContainText("Läckande slang på kylvätskan.");
  await page.getByRole("button", { name: "Öppna ärendet igen" }).click();
  const state = page.getByRole("region", { name: "Läget" });
  await expect(state).toContainText("Pågår");
  // Det som skrevs står kvar i formuläret, så att det går att lämna till kontroll och stänga igen.
  await page.getByRole("region", { name: "Lämna till kontroll" }).getByRole("button", { name: "Lämna till kontroll" }).click();
  await expect(state).toContainText("Väntar på kontroll");
  await page.getByRole("region", { name: "Kontrollera och stäng" }).getByLabel("Kontrollen").fill("Torrt efter en vecka.");
  await page.getByRole("button", { name: "Stäng ärendet" }).click();
  await expect(state).toContainText("Klar");

  // Personalen rapporterar i appen och tar hand om ärenden, men tar inte bort dem.
  await openDemo(page, "staff");
  await page.goto("/reports");
  await page.getByRole("link", { name: "Rapportera", exact: true }).click();
  const text = `Rapporterat i appen ${Date.now() % 100_000}`;
  await page.getByLabel("Vad har hänt?").fill(text);
  await page.getByLabel("Var?").selectOption({ label: "Kontoret" });
  await page.getByRole("button", { name: "Lägg in ärendet" }).click();
  const report = page.getByRole("region", { name: "Rapporten" });
  await expect(report).toContainText(text);
  await expect(report).toContainText("Kontoret");
  await expect(report).toContainText("Johan Berg");
  await expect(report).toContainText("I appen");
  await expect(page.getByRole("region", { name: "Ta hand om ärendet" })).toBeVisible();
  await expect(page.getByText("Ta bort ärendet")).toHaveCount(0);
  const url = page.url();

  // Läsaren ser allt men kan inte ta några steg.
  await openDemo(page, "reader");
  await page.goto("/reports");
  await expect(page.getByRole("link", { name: "Rapportera", exact: true })).toHaveCount(0);
  await page.goto(url);
  await expect(page.getByRole("region", { name: "Rapporten" })).toContainText(text);
  await expect(page.getByRole("region", { name: "Ta hand om ärendet" })).toHaveCount(0);
  await expect(page.getByText("+ Lägg till en åtgärd")).toHaveCount(0);
  await page.goto("/reports/new");
  await expect(page).toHaveURL(/\/overview$/);

  // Den ansvariga tar bort det.
  await openDemo(page);
  await page.goto(url);
  await page.getByText("Ta bort ärendet").first().click();
  await page.getByRole("button", { name: "Ta bort ärendet" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Kryssa i rutan för att ta bort.");
  await page.getByLabel("Ja, ta bort ärendet").check();
  await page.getByRole("button", { name: "Ta bort ärendet" }).click();
  await expect(page).toHaveURL(/\/reports$/);
  await expect(rows(page)).toHaveCount(5);
});

test("platser: lägg till, byt namn, stäng av, och QR-koden följer modulen", async ({ page, browser }) => {
  await openDemo(page);
  await page.goto("/settings");
  await expect(page.getByRole("region", { name: "Platser och QR-koder" })).toContainText("3 platser med egen QR-kod.");
  await page.getByRole("link", { name: "Öppna Platser" }).click();
  const list = page.getByRole("main").getByRole("listitem");
  await expect(list).toHaveCount(3);
  const name = `Svetsen ${Date.now() % 100_000}`;
  await page.getByLabel("Platsens namn").fill("Lagret");
  await page.getByRole("button", { name: "Lägg till platsen" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Det finns redan en plats med det namnet.");
  await page.getByLabel("Platsens namn").fill(name);
  await page.getByRole("button", { name: "Lägg till platsen" }).click();
  await expect(list).toHaveCount(4);
  const row = list.filter({ has: page.getByRole("textbox", { name: `Byt namn: ${name}` }) });
  await row.getByRole("textbox").fill(`${name} B`);
  await row.getByRole("button", { name: "Byt namn" }).click();
  const renamed = list.filter({ has: page.getByRole("textbox", { name: `Byt namn: ${name} B` }) });
  await expect(renamed).toHaveCount(1);
  const address = await qrAddress(page, `${name} B`);

  const phone = await visitor(browser);
  await phone.goto(address);
  await expect(phone.getByText(`Lindqvist Mekaniska · ${name} B`)).toBeVisible();

  // En avstängd plats tar inte emot något: sidan finns inte, och en rapport som ändå skickas stoppas.
  await page.goto("/settings/places");
  await renamed.getByRole("button", { name: "Stäng av" }).click();
  await expect(renamed).toContainText("Avstängd");
  await expect(renamed.getByRole("link", { name: "Skylt att skriva ut" })).toHaveCount(0);
  expect((await phone.goto(address))?.status()).toBe(404);
  const blocked = await phone.request.post("/api/report", { multipart: { code: address.split("/").pop()!, text: "Skickad till en avstängd plats" } });
  expect(blocked.status()).toBe(404);
  expect(await blocked.json()).toEqual({ error: "QR-koden gäller inte längre." });

  // Stängs modulen av finns det inget att göra på de andra platserna heller, och menyvalet försvinner.
  const kontoret = await qrAddress(page, "Kontoret");
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Avvikelser och rapporter" }).click();
  try {
    await expect(nav(page).getByRole("link", { name: "Avvikelser" })).toHaveCount(0);
    for (const path of ["/reports", "/reports/new"]) expect((await page.goto(path))?.status(), path).toBe(404);
    await phone.goto(kontoret);
    await expect(phone.getByText("Här finns inget att göra just nu.")).toBeVisible();
    expect((await phone.goto(kontoret.replace("/p/", "/r/")))?.status()).toBe(404);
    await page.goto("/overview");
    await expect(page.getByRole("region", { name: "Öppna avvikelser" })).toHaveCount(0);
    // Platserna finns kvar under inställningarna: kontrollerna använder dem också.
    await page.goto("/settings");
    await expect(page.getByRole("region", { name: "Platser och QR-koder" })).toBeVisible();
  } finally {
    await page.goto("/settings/modules");
    const off = page.getByRole("switch", { name: "Slå på Avvikelser och rapporter" });
    if (await off.count()) await off.click();
    await expect(nav(page).getByRole("link", { name: "Avvikelser" })).toBeVisible();
  }
  await phone.context().close();
  await page.goto("/reports");
  await expect(rows(page)).toHaveCount(5);

  // Bara den ansvariga sköter platserna.
  await page.goto(demoLink("staff"));
  await page.goto("/settings/places");
  await expect(page).toHaveURL(/\/overview$/);
});

/** Tar bort ärendet som är öppet på sidan. Ärendets åtgärder följer med. */
async function removeCase(page: Page) {
  await page.getByText("Ta bort ärendet").first().click();
  await page.getByLabel("Ja, ta bort ärendet").check();
  await page.getByRole("button", { name: "Ta bort ärendet" }).click();
  await expect(page).toHaveURL(/\/reports$/);
}

test("utan täckning: rapporten sparas i mobilen och skickas när nätet är tillbaka", async ({ page, browser }) => {
  await openDemo(page);
  const address = await qrAddress(page, "Verkstaden");
  const phone = await visitor(browser);
  await phone.goto(address);
  await expect(phone.getByRole("button", { name: "Skicka" })).toBeEnabled();
  const text = `Rapporterat utan täckning ${Date.now() % 100_000}`;
  await phone.getByLabel("Vad har hänt?").fill(text);

  // Nätet försvinner innan rapporten skickas.
  await phone.context().setOffline(true);
  await phone.getByRole("button", { name: "Skicka" }).click();
  await expect(phone.getByRole("status")).toContainText("Sparad i mobilen.");
  await expect(phone.getByRole("status")).toContainText("Rapporten skickas av sig själv när det finns täckning.");
  // En till går också att skriva, och formuläret säger vad som väntar.
  await phone.getByRole("button", { name: "Rapportera en till" }).click();
  await expect(phone.getByRole("note")).toHaveText("1 rapport väntar i mobilen och skickas när det finns täckning.");
  await page.goto("/reports?status=new");
  await expect(rows(page).filter({ hasText: text })).toHaveCount(0);

  // Nätet kommer tillbaka: kön skickas av sig själv, och det blir ett enda ärende.
  await phone.context().setOffline(false);
  await expect(phone.getByRole("note")).toHaveCount(0);
  await phone.reload();
  await expect(phone.getByRole("note")).toHaveCount(0);
  await phone.context().close();
  await page.goto("/reports?status=new");
  await expect(rows(page).filter({ hasText: text })).toHaveCount(1);
  await rows(page).filter({ hasText: text }).getByRole("link").click();
  await expect(page.getByRole("region", { name: "Rapporten" })).toContainText("Verkstaden");
  await removeCase(page);
  await expect(rows(page)).toHaveCount(5);
});

test("kundreklamation, länk till den som åtgärdar, och att en annan person ska stänga", async ({ page, browser }) => {
  await openDemo(page);
  await page.goto("/reports");
  // Demons kundreklamation står i listan med kunden.
  await expect(rows(page).filter({ hasText: "Kundreklamation: Nordbygg AB" })).toHaveCount(1);

  // En ny kundreklamation behöver en kund.
  await page.getByRole("link", { name: "Kundreklamation", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ny kundreklamation", level: 1 })).toBeVisible();
  const customer = `Bergs Bygg ${Date.now() % 100_000}`;
  await page.getByLabel("Kund").fill(" ");
  await page.getByLabel("Vad gäller reklamationen?").fill("Kranen som monterades i tisdags läcker.");
  await page.getByRole("button", { name: "Lägg in ärendet" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Skriv vilken kund det gäller.");
  await page.getByLabel("Kund").fill(customer);
  await page.getByLabel("Ordernummer").fill("7781");
  await page.getByRole("button", { name: "Lägg in ärendet" }).click();
  const report = page.getByRole("region", { name: "Rapporten" });
  await expect(report).toContainText("Kundreklamation");
  await expect(report).toContainText(customer);
  await expect(report).toContainText("7781");
  const url = page.url();
  const number = Number(/Ärende (\d+)/.exec((await page.getByRole("heading", { level: 1 }).textContent())!)![1]);

  try {
    // Länken till den som åtgärdar visas en gång.
    await page.getByText("Länk till den som åtgärdar").click();
    await page.getByRole("button", { name: "Skapa länk" }).click();
    const link = await page.getByLabel("Länk till ärendet").inputValue();
    expect(link).toMatch(/\/fix\/[\w-]{30,}$/);
    await page.reload();
    await page.getByText("Länk till den som åtgärdar").click();
    await expect(page.getByText(/En länk finns och gäller till \d{4}-\d{2}-\d{2}\./)).toBeVisible();

    // Hantverkaren öppnar länken utan inloggning: ser ärendet, och inget annat.
    const fixer = await visitor(browser);
    await fixer.goto(new URL(link).pathname);
    await expect(fixer.getByRole("heading", { name: `Åtgärda ärende ${number}`, level: 1 })).toBeVisible();
    await expect(fixer.getByRole("region", { name: "Rapporten" })).toContainText("Kranen som monterades i tisdags läcker.");
    await expect(fixer.getByText(customer)).toHaveCount(0);
    await fixer.getByLabel("Vad gjordes?").fill("Bytte packningen och drog åt kopplingen.");
    await fixer.getByRole("button", { name: "Skicka" }).click();
    // Namnet krävs: webbläsaren stannar på fältet, och inget skickas.
    await expect(fixer.getByLabel("Ditt namn")).toBeFocused();
    await expect(fixer.getByRole("status")).toHaveCount(0);
    await fixer.getByLabel("Ditt namn").fill("Rör-Olle");
    await fixer.getByRole("button", { name: "Skicka" }).click();
    await expect(fixer.getByRole("status")).toHaveText("Tack! Lindqvist Mekaniska har fått veta att det är åtgärdat.");
    // Länken fungerar en gång.
    await fixer.reload();
    await expect(fixer.locator("p[role=alert]")).toHaveText("Länken gäller inte längre.");
    await fixer.goto("/reports");
    await expect(fixer).toHaveURL(/\/login$/);
    await fixer.context().close();

    // Ärendet väntar på kontroll, och grundorsaken som hantverkaren inte skrev krävs när det stängs.
    await page.goto(url);
    const state = page.getByRole("region", { name: "Läget" });
    await expect(state).toContainText("Väntar på kontroll");
    await expect(state).toContainText("Åtgärdat av Rör-Olle via länk");
    const close = page.getByRole("region", { name: "Kontrollera och stäng" });
    await close.getByLabel("Varför hände det?").fill("Packningen var sliten.");
    await close.getByLabel("Kontrollen").fill("Tätt efter två dagar.");
    await close.getByRole("button", { name: "Stäng ärendet" }).click();
    await expect(state).toContainText("Klar");
    await page.goto("/log");
    const log = page.getByRole("main").getByRole("listitem");
    await expect(log.filter({ hasText: `Lämnade ärende ${number} till kontroll` })).toContainText("Rör-Olle (via länk)");
    await expect(log.filter({ hasText: `Skapade en länk till den som åtgärdar ärende ${number}` })).toBeVisible();

    // Inställningen: en annan person än den som åtgärdade ska stänga.
    await page.goto("/reports");
    await page.getByRole("link", { name: "Inställningar", exact: true }).last().click();
    await expect(page.getByRole("heading", { name: "Inställningar för avvikelser", level: 1 })).toBeVisible();
    await page.getByLabel(/En annan person än den som åtgärdade/).check();
    await page.getByRole("button", { name: "Spara inställningarna" }).click();
    await expect(page.getByRole("status")).toHaveText("Sparat.");
    await page.goto(url);
    await page.getByRole("button", { name: "Öppna ärendet igen" }).click();
    await expect(state).toContainText("Pågår");
    await page.getByRole("region", { name: "Lämna till kontroll" }).getByRole("button", { name: "Lämna till kontroll" }).click();
    await expect(state).toContainText("Väntar på kontroll");
    // Anna åtgärdade, så Anna får inte stänga.
    await expect(page.getByRole("region", { name: "Kontrollera och stäng" })).toContainText("Du åtgärdade ärendet. Någon annan ska kontrollera och stänga det.");
    await expect(page.getByRole("button", { name: "Stäng ärendet" })).toHaveCount(0);
    // Johan får.
    await openDemo(page, "staff");
    await page.goto(url);
    await page.getByRole("region", { name: "Kontrollera och stäng" }).getByRole("button", { name: "Stäng ärendet" }).click();
    await expect(page.getByRole("region", { name: "Läget" })).toContainText("Stängt av Johan Berg");
    // Personalen ändrar inte inställningarna.
    await page.goto("/reports/settings");
    await expect(page).toHaveURL(/\/overview$/);
  } finally {
    await openDemo(page);
    await page.goto("/reports/settings");
    await page.getByLabel(/En annan person än den som åtgärdade/).uncheck();
    await page.getByRole("button", { name: "Spara inställningarna" }).click();
    await expect(page.getByRole("status")).toHaveText("Sparat.");
    await page.goto(url);
    await removeCase(page);
  }
  await expect(rows(page)).toHaveCount(5);
});
