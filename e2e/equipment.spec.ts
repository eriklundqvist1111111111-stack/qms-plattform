import { expect, test, type Browser, type Page } from "@playwright/test";
import { readFirstSheet, writeSheet, XLSX_MIME, type Cell } from "../src/core/excel";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Utrustning och kalibrering (docs/utrustning.md): registret, det som görs regelbundet, spärren (även via
// platsens QR-kod, utan inloggning) och avvikelser per utrustning. Det första testet lägger upp ett eget
// företag, så att demon inte ändras.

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

test("utrustningen: registret, kalibrering som spärrar, QR-koden och en avvikelse", async ({ page, browser }) => {
  const company = unique(page, "Utrustningsföretaget");
  await newCompany(page, { company, admin: "Ulla Utrustning" });
  const main = page.getByRole("main");
  // Modulen är inte med från början i paketet Allmänt företag: den slås på under Inställningar.
  await expect(nav(page).getByRole("link", { name: "Utrustning", exact: true })).toHaveCount(0);
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Utrustning och kalibrering" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Utrustning och kalibrering" })).toBeVisible();
  await page.goto("/settings/places");
  await page.getByLabel("Platsens namn").fill("Mätrummet");
  await page.getByRole("button", { name: "Lägg till platsen" }).click();
  await expect(main.getByRole("textbox", { name: "Byt namn: Mätrummet" })).toBeVisible();
  const address = await qrAddress(page, "Mätrummet");
  const phone = await visitor(browser);

  await nav(page).getByRole("link", { name: "Utrustning", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Utrustning", level: 1 })).toBeVisible();
  await expect(page.getByText("Ingen utrustning inlagd än.")).toBeVisible();
  const list = page.getByRole("region", { name: "Utrustning", exact: true });

  // Registret: samma namn kan finnas med olika märkning, men inte med samma.
  await page.locator("#new-equipment-name").fill("Skjutmått");
  await page.locator("#new-equipment-tag").fill("M-001");
  await page.locator("#new-equipment-place").selectOption({ label: "Mätrummet" });
  await page.locator("#new-equipment-owner").selectOption({ label: "Ulla Utrustning" });
  await page.getByRole("button", { name: "Lägg till utrustningen" }).click();
  await expect(list.getByRole("link", { name: "Skjutmått (M-001)" })).toBeVisible();
  await page.locator("#new-equipment-name").fill("skjutmått");
  await page.locator("#new-equipment-tag").fill("m-001");
  await page.getByRole("button", { name: "Lägg till utrustningen" }).click();
  await expect(main.getByRole("alert")).toHaveText("Det finns redan en utrustning med det namnet och den märkningen.");
  await page.locator("#new-equipment-tag").fill("M-002");
  await page.getByRole("button", { name: "Lägg till utrustningen" }).click();
  await expect(list.getByRole("link", { name: "skjutmått (M-002)" })).toBeVisible();
  await expect(page.getByText("2 utrustningar. 0 är spärrade, 0 datum har passerat och 0 kommer inom 30 dagar.")).toBeVisible();
  const row = (name: string) => list.getByRole("listitem").filter({ hasText: name }).first();
  await expect(row("Skjutmått (M-001)")).toContainText("Mätrummet");
  await expect(row("Skjutmått (M-001)")).toContainText("Inget som ska göras regelbundet är inlagt.");

  // En kalibrering som spärrar, och som aldrig är gjord: utrustningen är spärrad, och det brådskar.
  await list.getByRole("link", { name: "Skjutmått (M-001)" }).click();
  await expect(page.getByRole("heading", { name: "Skjutmått (M-001)", level: 1 })).toBeVisible();
  const itemUrl = page.url();
  const checks = page.getByRole("region", { name: "Kalibrering, service och besiktning", exact: true });
  await checks.getByRole("button", { name: "Kalibrering", exact: true }).click();
  await expect(page.locator("#new-check-name")).toHaveValue("Kalibrering");
  await expect(page.locator("#new-check-blocks")).toBeChecked();
  await checks.getByRole("button", { name: "Lägg till", exact: true }).click();
  await expect(page.locator("#new-check-months")).toBeFocused();
  await page.locator("#new-check-months").fill("12");
  await checks.getByRole("button", { name: "Lägg till", exact: true }).click();
  const blocked = page.getByRole("region", { name: "Spärrad. Får inte användas.", exact: true });
  await expect(blocked).toContainText("Kalibrering: Inte gjord än.");
  const calibration = checks.getByRole("listitem").filter({ hasText: "Var 12:e månad." }).first();
  await expect(calibration).toContainText("Inte gjord");
  await expect(calibration).toContainText("Spärrar");
  await expect(nav(page).getByRole("link", { name: /^Utrustning/ })).toContainText("1 att se över");
  await page.goto("/overview");
  const todo = page.getByRole("region", { name: "Gör det här först" });
  await expect(todo.getByRole("listitem").first()).toContainText("Skjutmått (M-001) är spärrad");
  await expect(todo.getByRole("listitem").first()).toContainText("Får inte användas förrän det är gjort: Kalibrering.");
  await expect(todo.getByRole("listitem").first()).toContainText("Brådskar");

  // Platsens QR-kod visar spärren, utan inloggning.
  await phone.goto(address);
  await phone.getByRole("link", { name: "Se om utrustningen får användas" }).click();
  await expect(phone).toHaveURL(/\/u\/[a-z2-9]{12}$/);
  await expect(phone.getByRole("heading", { name: "Utrustning: Mätrummet", level: 1 })).toBeVisible();
  const tool = phone.getByRole("listitem").filter({ hasText: "Skjutmått (M-001)" }).first();
  await expect(tool).toContainText("Spärrad. Får inte användas.");
  await expect(tool).toContainText("Kalibrering: Inte gjord än.");
  // Bara det som står på platsen visas.
  await expect(phone.getByText("M-002")).toHaveCount(0);

  // När kalibreringen är registrerad hävs spärren.
  await todo.getByRole("link", { name: /Skjutmått \(M-001\) är spärrad/ }).click();
  await expect(page.getByRole("heading", { name: "Skjutmått (M-001)", level: 1 })).toBeVisible();
  await calibration.getByText("Registrera att det är gjort").click();
  await calibration.getByLabel("Anteckning", { exact: true }).fill("Kalibrerad av Mätcenter Norr, protokoll 2291.");
  await calibration.getByLabel("Var finns protokollet? (frivilligt)").fill("Mappen Kalibrering på servern");
  await calibration.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(calibration.getByText("I ordning", { exact: true })).toBeVisible();
  await expect(calibration).toContainText(/Nästa senast \d+ [a-z]+ \d{4}\./);
  await expect(blocked).toHaveCount(0);
  await expect(page.getByText("Får användas", { exact: true })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: /^Utrustning/ })).toHaveText("Utrustning");
  await phone.reload();
  await expect(tool).toContainText("Får användas");
  await expect(tool).toContainText(/Kalibrering: Nästa senast \d+ [a-z]+ \d{4}\./);

  // Ett underkännande behöver en anteckning, spärrar igen och kan bli en åtgärd.
  await calibration.getByLabel("Underkänd").check();
  await expect(calibration).toContainText("Efter ett underkännande: tänk efter om det som har mätts");
  await calibration.getByLabel("Anteckning", { exact: true }).fill("");
  await calibration.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(calibration.getByRole("alert")).toHaveText("Skriv vad som var fel.");
  await calibration.getByLabel("Anteckning", { exact: true }).fill("Visar 0,03 mm fel.");
  await calibration.getByLabel("En åtgärd till handlingsplanen (frivilligt)").fill("Kontrollera det som har mätts sedan förra kalibreringen");
  await calibration.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(blocked).toContainText(/Kalibrering: Underkänd \d+ [a-z]+\. Gör om den\./);
  await calibration.getByText("Gjort tidigare (2)").click();
  const failed = calibration.getByRole("listitem").filter({ hasText: "Visar 0,03 mm fel." });
  await expect(failed).toContainText("Underkänd");
  await expect(failed).toContainText("Registrerad av Ulla Utrustning.");
  await expect(calibration.getByRole("listitem").filter({ hasText: "protokoll 2291" })).toContainText("Protokoll: Mappen Kalibrering på servern");
  await failed.getByRole("link", { name: "Blev en åtgärd: Kontrollera det som har mätts sedan förra kalibreringen" }).click();
  await expect(page).toHaveURL(/\/plan#a-/);
  const action = page.getByRole("listitem").filter({ hasText: "Kontrollera det som har mätts sedan förra kalibreringen" });
  await expect(action).toContainText("Visar 0,03 mm fel.");
  await expect(action.getByRole("link", { name: "Utrustning och kalibrering" })).toBeVisible();
  await page.goto(itemUrl);
  await calibration.getByText("Registrera att det är gjort").click();
  await calibration.getByLabel("Anteckning", { exact: true }).fill("Justerad och kalibrerad på nytt.");
  await calibration.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(blocked).toHaveCount(0);

  // En service som inte spärrar, och som har gått ut: det syns, men brådskar inte.
  await checks.getByText("+ Lägg till något som ska göras regelbundet").click();
  await checks.getByRole("button", { name: "Service", exact: true }).click();
  await expect(page.locator("#new-check-blocks")).not.toBeChecked();
  await page.locator("#new-check-months").fill("6");
  await page.locator("#new-check-last").fill("2025-01-10");
  await checks.getByRole("button", { name: "Lägg till", exact: true }).click();
  const service = checks.getByRole("listitem").filter({ hasText: "Var 6:e månad." }).first();
  await expect(service).toContainText("Har gått ut");
  await expect(service).toContainText("Skulle ha gjorts senast 10 juli 2025.");
  await expect(blocked).toHaveCount(0);
  await page.goto("/overview");
  const late = todo.getByRole("listitem").filter({ hasText: "Service för Skjutmått (M-001) är inte i ordning" });
  await expect(late).toBeVisible();
  await expect(late).not.toContainText("Brådskar");
  await page.goto("/equipment");
  await expect(page.getByText("2 utrustningar. 0 är spärrade, 1 datum har passerat och 0 kommer inom 30 dagar.")).toBeVisible();
  await expect(row("Skjutmått (M-001)")).toContainText("Service: Skulle ha gjorts senast 10 juli 2025.");

  // En avvikelse om utrustningen, rapporterad från dess sida.
  await page.goto(itemUrl);
  const about = page.getByRole("region", { name: "Avvikelser", exact: true });
  await expect(about).toContainText("Inga avvikelser än.");
  await about.getByRole("link", { name: "Rapportera en avvikelse" }).click();
  await expect(page.getByRole("heading", { name: "Rapportera", level: 1 })).toBeVisible();
  // Bara en modul erbjuder något att välja: då heter fältet som den.
  await expect(page.getByLabel("Utrustning", { exact: true })).toHaveValue(/^equipment:/);
  await expect(page.locator("#rep-subject").locator("option:checked")).toHaveText("Skjutmått (M-001)");
  await page.getByLabel("Vad har hänt?").fill("Skjutmåttet har tappats i golvet.");
  await page.getByRole("button", { name: "Lägg in ärendet" }).click();
  await expect(page.getByRole("heading", { name: /^Ärende \d+$/, level: 1 })).toBeVisible();
  const reportUrl = page.url();
  const report = page.getByRole("region", { name: "Rapporten", exact: true });
  await expect(report.locator("dl")).toContainText("UtrustningSkjutmått (M-001)");
  await page.goto(itemUrl);
  await expect(about.getByRole("listitem").filter({ hasText: "Skjutmåttet har tappats i golvet." })).toContainText("Öppen");
  await page.goto("/equipment");
  await expect(row("Skjutmått (M-001)")).toContainText("Avvikelser: 1 det senaste året. Öppna: 1.");

  // Guiden frågar efter utrustningen, och besvarar frågan själv när allt är i ordning. Året visar datumen.
  await page.goto("/guide/kvalitet");
  await expect(page.getByText("Håller ni reda på när mätverktyg, maskiner och fordon ska kalibreras, servas eller besiktas?")).toBeVisible();
  await expect(page.getByText("Appen ser att allt som ska göras med utrustningen är i ordning.")).toHaveCount(0);
  await page.goto(itemUrl);
  await service.getByText("Registrera att det är gjort").click();
  await service.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(service.getByText("I ordning", { exact: true })).toBeVisible();
  await page.goto("/guide/kvalitet");
  await expect(page.getByText("Appen ser att allt som ska göras med utrustningen är i ordning.")).toBeVisible();
  await page.goto("/year");
  await expect(main).toContainText("Kalibrering: Skjutmått (M-001)");
  await expect(main).toContainText("Service: Skjutmått (M-001)");

  // Allt står i ändringsloggen.
  await page.goto("/log");
  for (const text of ["Lade till utrustningen Skjutmått (M-001)", "Lade till Kalibrering för Skjutmått (M-001)", "Registrerade Kalibrering för Skjutmått (M-001): underkänd", "Registrerade Kalibrering för Skjutmått (M-001): godkänd"]) await expect(page.getByText(text, { exact: true }).first()).toBeVisible();

  // En avstängd modul syns inte, och dess sidor finns inte: inte heller QR-sidan eller fältet på
  // avvikelsen. Det som är sparat ligger kvar.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Utrustning och kalibrering" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Utrustning och kalibrering" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Utrustning", exact: true })).toHaveCount(0);
  for (const path of ["/equipment", new URL(itemUrl).pathname]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  }
  expect((await phone.goto(address.replace("/p/", "/u/")))?.status()).toBe(404);
  await page.goto(reportUrl);
  await expect(page.getByRole("heading", { name: /^Ärende \d+$/, level: 1 })).toBeVisible();
  await expect(report.locator("dl")).not.toContainText("Skjutmått");
  await page.goto("/guide/kvalitet");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Håller ni reda på när mätverktyg")).toHaveCount(0);
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Utrustning och kalibrering" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Utrustning och kalibrering" })).toBeVisible();
  await page.goto(reportUrl);
  await expect(report.locator("dl")).toContainText("UtrustningSkjutmått (M-001)");

  // Det som inte används längre visas inte i listan eller via QR-koden, men finns kvar.
  await page.goto(itemUrl);
  await page.getByRole("button", { name: "Används inte längre", exact: true }).click();
  await expect(page.getByRole("button", { name: "Används igen" })).toBeVisible();
  await page.getByRole("link", { name: "Till utrustningen" }).click();
  await expect(page.getByText("1 utrustning. 0 är spärrade, 0 datum har passerat och 0 kommer inom 30 dagar.")).toBeVisible();
  await expect(list.getByRole("link", { name: "Skjutmått (M-001)" })).toHaveCount(0);
  await page.getByRole("link", { name: "Visa även den som inte används" }).click();
  await expect(row("Skjutmått (M-001)")).toContainText("Används inte");
  await phone.goto(address.replace("/p/", "/u/"));
  await expect(phone.getByText("Här finns ingen utrustning inlagd.")).toBeVisible();
  await phone.context().close();
});

test("demon har utrustning, QR-koden visar att trucken får användas, och rollerna styr vad som går att göra", async ({ page, browser }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Utrustning", exact: true }).click();
  await expect(page.getByText("5 utrustningar. 0 är spärrade, 0 datum har passerat och 1 kommer inom 30 dagar.")).toBeVisible();
  // Inget är spärrat och inget datum har passerat i demon: ingen siffra i menyn.
  await expect(nav(page).getByRole("link", { name: "Utrustning", exact: true })).toHaveText("Utrustning");
  const list = page.getByRole("region", { name: "Utrustning", exact: true });
  const row = (name: string) => list.getByRole("listitem").filter({ hasText: name }).first();
  await expect(row("Mikrometer (M-002)")).toContainText("Snart dags");
  await expect(row("Motviktstruck (T-01)")).toContainText("Lagret");
  await expect(row("Motviktstruck (T-01)")).toContainText(/Besiktning: Nästa senast/);
  // En av demons avvikelser gäller bandsågen.
  await expect(row("Bandsåg (V-03)")).toContainText("Avvikelser: 1 det senaste året. Öppna: 1.");
  await expect(page.getByText("+ Ny utrustning")).toBeVisible();

  // Både leverantörer och utrustning finns att välja på en avvikelse: ett fält, med var sin grupp.
  await page.goto("/reports/new");
  const subject = page.getByLabel("Gäller (frivilligt)");
  await expect(subject.locator("optgroup")).toHaveCount(2);
  await expect(subject.locator("optgroup").first()).toHaveAttribute("label", "Leverantör");
  await expect(subject.locator("optgroup").last()).toHaveAttribute("label", "Utrustning");
  await expect(subject.locator("option").first()).toHaveText("Inget särskilt");

  // Trucken står på Lagret: platsens QR-kod visar att den får användas.
  const address = await qrAddress(page, "Lagret");
  const phone = await visitor(browser);
  await phone.goto(address);
  await phone.getByRole("link", { name: "Se om utrustningen får användas" }).click();
  const truck = phone.getByRole("listitem").filter({ hasText: "Motviktstruck (T-01)" }).first();
  await expect(truck).toContainText("Får användas");
  await expect(truck).toContainText(/Service: Nästa senast/);
  await phone.context().close();

  // Personalen registrerar att något är gjort, men ändrar inte registret eller vad som ska göras.
  await openDemo(page, "staff");
  await page.goto("/equipment");
  await expect(page.getByText("+ Ny utrustning")).toHaveCount(0);
  await list.getByRole("link", { name: "Motviktstruck (T-01)" }).click();
  await expect(page.getByText("Registrera att det är gjort").first()).toBeVisible();
  await expect(page.getByText("+ Lägg till något som ska göras regelbundet")).toHaveCount(0);
  await expect(page.getByText("Ändra uppgifterna")).toHaveCount(0);

  // Läsaren ser allt men kan inte ändra något.
  await openDemo(page, "reader");
  await page.goto("/equipment");
  await list.getByRole("link", { name: "Motviktstruck (T-01)" }).click();
  await expect(page.getByRole("region", { name: "Kalibrering, service och besiktning", exact: true })).toContainText("Besiktning");
  await expect(page.getByText("Registrera att det är gjort")).toHaveCount(0);
});

const REPORT = Buffer.from("%PDF-1.4\n% En påhittad kalibreringsrapport till testet\n", "utf8");

test("ett labb: tillverkare och serienummer, kontroll var tionde dag, rapporten som fil och översikten med siffror", async ({ page, browser }) => {
  await newCompany(page, { company: unique(page, "Labbföretaget"), admin: "Julia Labb" });
  const main = page.getByRole("main");
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Utrustning och kalibrering" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Utrustning och kalibrering" })).toBeVisible();

  // Instrumentet läggs in med tillverkare, modell och serienummer.
  await page.goto("/equipment");
  await expect(main.getByRole("region", { name: "Läget just nu" })).toHaveCount(0);
  await page.locator("#new-equipment-name").fill("Inkubator");
  await page.locator("#new-equipment-tag").fill("BA 003");
  await page.getByLabel("Tillverkare (frivilligt)").fill("Heracell");
  await page.getByLabel("Modell (frivilligt)").fill("150i");
  await page.getByLabel("Serienummer (frivilligt)").fill("471-1348");
  await page.getByRole("button", { name: "Lägg till utrustningen" }).click();
  await main.getByRole("link", { name: "Inkubator (BA 003)" }).click();
  await expect(page.getByRole("heading", { name: "Inkubator (BA 003)", level: 1 })).toBeVisible();
  const details = page.getByRole("region", { name: "Uppgifter" });
  await expect(details).toContainText("Tillverkare: Heracell");
  await expect(details).toContainText("Modell: 150i");
  await expect(details).toContainText("Serienummer: 471-1348");

  // En mellanliggande kontroll var tionde dag: mer än ett år i dagar går inte.
  const checks = page.getByRole("region", { name: "Kalibrering, service och besiktning" });
  await page.locator("#new-check-name").fill("Mellanliggande kontroll");
  await page.locator("#new-check-every").selectOption({ label: "dagar" });
  await page.locator("#new-check-months").fill("10");
  await page.getByRole("button", { name: "Lägg till", exact: true }).click();
  const row = checks.getByRole("listitem").filter({ hasText: "Var 10:e dag." }).first();
  await expect(row).toContainText("Inte gjord");

  // Från början går det inte att bifoga filer: den ansvariga slår på det.
  await row.getByText("Registrera att det är gjort").click();
  await expect(row.getByLabel("Bifoga protokollet eller intyget som fil (frivilligt)")).toHaveCount(0);
  await expect(checks).toContainText("Protokoll och intyg kan bifogas som filer, om uppladdning slås på.");
  await checks.getByRole("button", { name: "Slå på uppladdning av filer" }).click();
  await expect(checks.getByRole("button", { name: "Slå på uppladdning av filer" })).toHaveCount(0);

  // En sorts fil som inte tas emot stoppas innan något sparas. Med en PDF sparas tillfället och filen.
  if (!(await row.getByLabel("När?").isVisible())) await row.getByText("Registrera att det är gjort").click();
  const file = row.getByLabel("Bifoga protokollet eller intyget som fil (frivilligt)");
  await file.setInputFiles({ name: "skript.html", mimeType: "text/html", buffer: Buffer.from("<p>hej</p>") });
  await row.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(row.getByRole("alert")).toContainText("Den sortens fil tas inte emot.");
  await expect(row).toContainText("Inte gjord");
  await file.setInputFiles({ name: "Kalibreringsrapport inkubator.pdf", mimeType: "application/pdf", buffer: REPORT });
  await row.getByLabel("Anteckning").fill("Utförd enligt ID 061a.");
  await row.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(row).toContainText("I ordning");
  await row.getByText("Gjort tidigare (1)").click();
  const link = row.getByRole("link", { name: "Ladda ner Kalibreringsrapport-inkubator.pdf" });
  await expect(link).toBeVisible();
  await expect(row).toContainText("Registrerad av Julia Labb.");

  // Filen laddas ner genom appen, som en bilaga, och bara av den som är inloggad.
  const href = (await link.getAttribute("href"))!;
  const got = await page.request.get(href);
  expect(got.status()).toBe(200);
  expect(got.headers()["content-type"]).toBe("application/pdf");
  expect(got.headers()["content-disposition"]).toContain("attachment");
  expect((await got.body()).equals(REPORT)).toBe(true);
  const stranger = await browser.newContext();
  expect((await stranger.request.get(href, { maxRedirects: 0 })).status()).not.toBe(200);
  await stranger.close();
  expect((await page.request.get("/equipment/file/finns-inte")).status()).toBe(404);

  // Nästa gång blir en ny rad: den förra står kvar, med sin fil.
  if (!(await row.getByLabel("När?").isVisible())) await row.getByText("Registrera att det är gjort").click();
  await row.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(row.getByText("Gjort tidigare (2)")).toBeVisible();
  if (!(await row.getByRole("link", { name: "Ladda ner Kalibreringsrapport-inkubator.pdf" }).isVisible())) await row.getByText("Gjort tidigare (2)").click();
  await expect(row.getByRole("link", { name: "Ladda ner Kalibreringsrapport-inkubator.pdf" })).toHaveCount(1);
  // Tillfället utan fil kan få en i efterhand.
  await row.getByText("Bifoga en fil").click();
  await row.locator('input[type="file"]').last().setInputFiles({ name: "Intyg.pdf", mimeType: "application/pdf", buffer: REPORT });
  await row.getByRole("button", { name: "Ladda upp filen" }).click();
  await expect(row.getByRole("link", { name: "Ladda ner Intyg.pdf" })).toBeVisible();

  // En kalibrering som aldrig är gjord och spärrar räknas som försenad. Översikten visar siffrorna.
  await page.locator("#new-check-name").fill("Kalibrering");
  await page.locator("#new-check-months").fill("12");
  await page.locator("#new-check-blocks").check();
  await page.getByRole("button", { name: "Lägg till", exact: true }).click();
  await expect(checks.getByRole("listitem").filter({ hasText: "Var 12:e månad." }).first()).toBeVisible();
  await page.goto("/equipment");
  const dash = main.getByRole("region", { name: "Läget just nu" });
  const tile = (name: string) => dash.locator("dl > div").filter({ hasText: name }).locator("dd");
  await expect(tile("Försenat")).toHaveText("1");
  await expect(tile("I dag")).toHaveText("0");
  await expect(tile("Inom 30 dagar")).toHaveText("1");
  await expect(tile("I ordning")).toHaveText("0");
  const upcoming = dash.getByRole("list", { name: "Att göra de närmaste 30 dagarna" });
  await expect(upcoming.getByRole("listitem")).toHaveCount(2);
  await expect(upcoming.getByRole("listitem").first()).toContainText("Försenat");
  await expect(upcoming.getByRole("listitem").first()).toContainText("Kalibrering: Inkubator (BA 003)");
  await expect(upcoming.getByRole("listitem").last()).toContainText("Om 10 dagar");
  await expect(upcoming.getByRole("listitem").last()).toContainText("Mellanliggande kontroll: Inkubator (BA 003)");

  // Ändringsloggen säger vad som laddades upp.
  await page.goto("/log");
  await expect(page.getByText(/^Laddade upp filen Kalibreringsrapport-inkubator\.pdf till Inkubator \(BA 003\): Mellanliggande kontroll/).first()).toBeVisible();
});

test("historiken läses in från Excel: utrustningen läggs upp, varje tillfälle sparas, och samma fil kan läsas in igen", async ({ page }) => {
  await newCompany(page, { company: unique(page, "Historikföretaget"), admin: "Hedvig Historik" });
  const main = page.getByRole("main");
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Utrustning och kalibrering" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Utrustning och kalibrering" })).toBeVisible();
  await page.goto("/equipment");
  await page.getByRole("link", { name: "Läs in historik från Excel" }).click();
  await expect(page.getByRole("heading", { name: "Läs in historik från Excel", level: 1 })).toBeVisible();

  // Mallen har rubrikerna som känns igen.
  const [template] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Hämta en tom mall" }).click()]);
  expect(template.suggestedFilename()).toBe("utrustning-historik-mall.xlsx");
  const { readFile } = await import("node:fs/promises");
  const head = (await readFirstSheet(await readFile(await template.path())))[0]!.map(String);
  expect(head).toEqual(["Utrustning", "Märkning", "Tillverkare", "Modell", "Serienummer", "Vad", "Hur ofta", "Dag", "Resultat", "Nästa gång", "Utförd av", "Anteckning", "Protokoll"]);

  // En fil som den kunde se ut från ett annat system: engelska rubriker, och en rad med fel.
  const sheet = (rows: Cell[][]) => Buffer.from(writeSheet("Historik", ["Equipment", "Gage ID", "Manufacturer", "Activity", "Calibration Date", "Result", "Next Due", "Technician", "Internt nr"].map((title) => ({ title })), rows));
  const rows: Cell[][] = [
    ["Våg", "BA 061", "SAUTER", "Mellanliggande kontroll", "14/Jul/2026", "Pass", "14/Oct/2026", "julia@labbet.test", "x"],
    ["Våg", "BA 061", "SAUTER", "Mellanliggande kontroll", "14/Oct/2026", "Pass", "14/Jan/2027", "julia@labbet.test", "x"],
    ["Flödescytometer", "BA 026", "", "Underhåll", "10/Dec/2026", "Pass", "10/Feb/2027", "", "x"],
    ["Frys 2", "", "", "", "03/04/2026", "Pass", "", "", "x"],
  ];
  const file = page.getByLabel("Excel-fil (.xlsx)");
  await file.setInputFiles({ name: "historik.xlsx", mimeType: XLSX_MIME, buffer: sheet(rows) });
  await page.getByRole("button", { name: "Visa vad som kommer in" }).click();
  const preview = page.getByRole("region", { name: "Det här kommer in" });
  await expect(preview).toContainText("Tillfällen som läses in: 3.");
  await expect(preview).toContainText("Utrustning som läggs upp (2): Våg (BA 061), Flödescytometer (BA 026)");
  await expect(preview).toContainText("Görs regelbundet och läggs upp (2): Våg (BA 061): Mellanliggande kontroll, Flödescytometer (BA 026): Underhåll");
  await expect(preview).toContainText("Kolumner som hoppas över: Internt nr");
  await expect(preview).toContainText("Rader med fel som inte läses in: 1.");
  await expect(preview).toContainText("Rad 5 (Frys 2): Dagen går inte att läsa. Skriv den som 2026-10-14.");
  // Inget är sparat än.
  await preview.getByRole("button", { name: "Läs in", exact: true }).click();
  await expect(main.getByRole("status")).toHaveText("Inlästa tillfällen: 3. Ny utrustning: 2.");
  await main.getByRole("link", { name: "Öppna registret" }).click();

  // Vågen har hela sin historik, med vem som gjorde det, och nästa gång är i januari.
  await main.getByRole("region", { name: "Utrustning", exact: true }).getByRole("link", { name: "Våg (BA 061)", exact: true }).click();
  await expect(page.getByRole("region", { name: "Uppgifter" })).toContainText("Tillverkare: SAUTER");
  const row = page.getByRole("region", { name: "Kalibrering, service och besiktning" }).getByRole("listitem").filter({ hasText: "Var 3:e månad." }).first();
  await expect(row).toContainText("Mellanliggande kontroll");
  await expect(row).toContainText("14 jan 2027");
  await row.getByText("Gjort tidigare (2)").click();
  await expect(row).toContainText("Registrerad av julia@labbet.test.");

  // Samma fil en gång till, med en ny rad: bara den nya kommer in.
  await page.goto("/equipment/import");
  await page.getByLabel("Excel-fil (.xlsx)").setInputFiles({ name: "historik.xlsx", mimeType: XLSX_MIME, buffer: sheet([...rows.slice(0, 3), ["Flödescytometer", "BA 026", "", "Underhåll", "10/Oct/2026", "Fail", "", "", "x"]]) });
  await page.getByRole("button", { name: "Visa vad som kommer in" }).click();
  await expect(preview).toContainText("Tillfällen som läses in: 1.");
  await expect(preview).toContainText("Tillfällen som redan finns och hoppas över: 3.");
  await preview.getByRole("button", { name: "Läs in", exact: true }).click();
  await expect(main.getByRole("status")).toHaveText("Inlästa tillfällen: 1. Ny utrustning: 0. Fanns redan och hoppades över: 3.");

  // En fil som inte är Excel stoppas.
  await page.goto("/equipment/import");
  await page.getByLabel("Excel-fil (.xlsx)").setInputFiles({ name: "historik.csv", mimeType: "text/csv", buffer: Buffer.from("a;b") });
  await page.getByRole("button", { name: "Visa vad som kommer in" }).click();
  await expect(main.getByRole("alert")).toContainText("Filen ska vara en Excel-fil (.xlsx).");
});
