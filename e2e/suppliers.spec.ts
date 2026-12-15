import { expect, test } from "@playwright/test";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Leverantörer (docs/leverantorer.md): registret, intyg och avtal med slutdatum, bedömningen en gång om året,
// och avvikelser per leverantör. Det första testet lägger upp ett eget företag, så att demon inte ändras.

test("leverantörerna: registret, ett intyg som har gått ut, en bedömning och en avvikelse", async ({ page }) => {
  const company = unique(page, "Leverantörsföretaget");
  await newCompany(page, { company, admin: "Lea Leverans" });
  const main = page.getByRole("main");
  // Modulen är inte med från början i paketet Allmänt företag: den slås på under Inställningar.
  await expect(nav(page).getByRole("link", { name: "Leverantörer", exact: true })).toHaveCount(0);
  await page.goto("/reports/new");
  await expect(page.locator("#rep-subject-suppliers")).toHaveCount(0);
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Leverantörer" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Leverantörer" })).toBeVisible();
  await nav(page).getByRole("link", { name: "Leverantörer", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Leverantörer", level: 1 })).toBeVisible();
  await expect(page.getByText("Inga leverantörer inlagda än.")).toBeVisible();
  const list = page.getByRole("region", { name: "Leverantörer", exact: true });

  // Registret: namnet krävs och kan inte finnas två gånger. Formuläret står kvar öppet.
  await page.locator("#new-supplier-name").fill("Stål AB");
  await page.locator("#new-supplier-supplies").fill("Stål och plåt");
  await page.locator("#new-supplier-owner").selectOption({ label: "Lea Leverans" });
  await page.locator("#new-supplier-critical").check();
  await page.getByRole("button", { name: "Lägg till leverantören" }).click();
  await expect(list.getByRole("link", { name: "Stål AB" })).toBeVisible();
  await page.locator("#new-supplier-name").fill("stål ab");
  await page.getByRole("button", { name: "Lägg till leverantören" }).click();
  await expect(main.getByRole("alert")).toHaveText("Det finns redan en leverantör med det namnet.");
  await page.locator("#new-supplier-name").fill("Kontorsvaror AB");
  await page.getByRole("button", { name: "Lägg till leverantören" }).click();
  await expect(list.getByRole("link", { name: "Kontorsvaror AB" })).toBeVisible();
  // En viktig leverantör som inte är bedömd räknas som en att bedöma. Den andra har inget datum att hålla.
  await expect(page.getByText("2 leverantörer. 0 intyg har gått ut, 0 går ut inom 30 dagar och 1 ska bedömas.")).toBeVisible();
  const row = (name: string) => list.getByRole("listitem").filter({ hasText: name });
  await expect(row("Stål AB")).toContainText("Viktig");
  await expect(row("Stål AB")).toContainText("Inte bedömd");
  await expect(row("Stål AB")).toContainText("Stål och plåt");
  await expect(row("Kontorsvaror AB")).not.toContainText("Inte bedömd");

  // Ett intyg som har gått ut: det syns i menyn och på översikten.
  await list.getByRole("link", { name: "Stål AB" }).click();
  await expect(page.getByRole("heading", { name: "Stål AB", level: 1 })).toBeVisible();
  const supplierUrl = page.url();
  const certs = page.getByRole("region", { name: "Intyg och avtal", exact: true });
  await expect(certs).toContainText("Inga intyg eller avtal inlagda.");
  await certs.getByText("+ Lägg till ett intyg eller avtal").click();
  await certs.getByRole("button", { name: "ISO 9001-certifikat", exact: true }).click();
  await expect(page.locator("#new-cert-name")).toHaveValue("ISO 9001-certifikat");
  await page.locator("#new-cert-expires").fill("2025-05-10");
  await page.locator("#new-cert-location").fill("Mappen Leverantörer på servern");
  await certs.getByRole("button", { name: "Lägg till", exact: true }).click();
  const iso = certs.getByRole("listitem").filter({ hasText: "ISO 9001-certifikat" });
  await expect(iso).toContainText("Har gått ut");
  await expect(iso).toContainText("Gick ut 10 maj 2025.");
  await expect(iso).toContainText("Finns: Mappen Leverantörer på servern");
  await expect(nav(page).getByRole("link", { name: /^Leverantörer/ })).toContainText("1 att se över");
  await page.goto("/overview");
  const todo = page.getByRole("region", { name: "Gör det här först" });
  await expect(todo).toContainText("ISO 9001-certifikat från Stål AB har gått ut");
  await todo.getByRole("link", { name: /ISO 9001-certifikat från Stål AB har gått ut/ }).click();
  await expect(page.getByRole("heading", { name: "Stål AB", level: 1 })).toBeVisible();

  // Förnyat: samma rad får ett nytt datum. Ett avtal utan slutdatum gäller tills vidare.
  await iso.getByText("Ändra eller förnya").click();
  await iso.getByLabel("Gäller till (frivilligt)").fill("2029-05-10");
  await iso.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(iso).toContainText("Gäller till 10 maj 2029.");
  await expect(iso.getByText("Gäller", { exact: true })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: /^Leverantörer/ })).toHaveText("Leverantörer");
  // Förslaget som redan finns visas inte längre.
  await certs.getByText("+ Lägg till ett intyg eller avtal").click();
  await expect(certs.getByRole("button", { name: "ISO 9001-certifikat", exact: true })).toHaveCount(0);
  await certs.getByRole("button", { name: "Avtal", exact: true }).click();
  await certs.getByRole("button", { name: "Lägg till", exact: true }).click();
  await expect(certs.getByRole("listitem").filter({ hasText: "Avtal" })).toContainText("Gäller tills vidare.");

  // Bedömningen: en anmärkning behöver en kommentar. En åtgärd hamnar i handlingsplanen.
  const reviews = page.getByRole("region", { name: "Bedömningar", exact: true });
  await expect(reviews).toContainText("Viktig leverantör som inte är bedömd än.");
  await expect(reviews).toContainText("Ingen bedömning är gjord än.");
  await reviews.getByText("+ Gör en bedömning").click();
  await expect(reviews).toContainText("Avvikelser det senaste året: 0.");
  for (const label of ["Levererar i tid", "Svarar snabbt, och rättar till det som blir fel", "Intyg och avtal är aktuella"]) await reviews.getByLabel(label).check();
  await reviews.getByLabel("Godkänd med anmärkning").check();
  await reviews.getByRole("button", { name: "Spara bedömningen" }).click();
  await expect(reviews.getByRole("alert")).toHaveText("Skriv en kommentar om vad anmärkningen gäller.");
  await reviews.getByLabel("Kommentar").fill("Två leveranser med fel mått under året.");
  await reviews.getByLabel("En åtgärd till handlingsplanen (frivilligt)").fill("Ta upp måtten med leverantören");
  await reviews.getByRole("button", { name: "Spara bedömningen" }).click();
  const done = reviews.getByRole("listitem").filter({ hasText: "Två leveranser med fel mått under året." });
  await expect(done).toContainText("Godkänd med anmärkning");
  await expect(done.getByRole("listitem").filter({ hasText: "Levererar i tid" })).toContainText("Fungerar");
  await expect(done.getByRole("listitem").filter({ hasText: "Levererar det vi har beställt" })).toContainText("Fungerar inte");
  await expect(done).toContainText("Bedömd av Lea Leverans.");
  await expect(reviews).toContainText(/Nästa bedömning senast \d+ [a-z]+ \d{4}\./);
  await done.getByRole("link", { name: "Blev en åtgärd: Ta upp måtten med leverantören" }).click();
  await expect(page).toHaveURL(/\/plan#a-/);
  const action = page.getByRole("listitem").filter({ hasText: "Ta upp måtten med leverantören" });
  await expect(action).toContainText("Från bedömningen av Stål AB (godkänd med anmärkning).");
  await expect(action.getByRole("link", { name: "Leverantörer" })).toBeVisible();

  // En avvikelse om leverantören, rapporterad från leverantörens sida.
  await page.goto(supplierUrl);
  const about = page.getByRole("region", { name: "Avvikelser", exact: true });
  await expect(about).toContainText("Inga avvikelser än.");
  await about.getByRole("link", { name: "Rapportera en avvikelse" }).click();
  await expect(page.getByRole("heading", { name: "Rapportera", level: 1 })).toBeVisible();
  await expect(page.locator("#rep-subject-suppliers")).toHaveValue(/^suppliers:/);
  await expect(page.locator("#rep-subject-suppliers").locator("option:checked")).toHaveText("Stål AB");
  await page.getByLabel("Vad har hänt?").fill("En plåt i leveransen var 2 mm för kort.");
  await page.getByRole("button", { name: "Lägg in ärendet" }).click();
  await expect(page.getByRole("heading", { name: /^Ärende \d+$/, level: 1 })).toBeVisible();
  const reportUrl = page.url();
  const report = page.getByRole("region", { name: "Rapporten", exact: true });
  await expect(report.locator("dl")).toContainText("LeverantörStål AB");
  // Det går att ändra vad ärendet gäller i efterhand, till exempel för en rapport som kom via en QR-kod.
  await report.getByText("Vad gäller ärendet?").click();
  await page.locator("#rep-subject-edit-suppliers").selectOption({ label: "Ingen leverantör" });
  await report.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(report.getByRole("status")).toHaveText("Sparat.");
  await expect(report.locator("dl")).not.toContainText("Stål AB");
  await page.locator("#rep-subject-edit-suppliers").selectOption({ label: "Stål AB" });
  await report.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(report.locator("dl")).toContainText("LeverantörStål AB");

  // Avvikelsen räknas på leverantören: på dess sida, i listan och i nästa bedömning.
  await page.goto(supplierUrl);
  const linked = about.getByRole("listitem").filter({ hasText: "En plåt i leveransen var 2 mm för kort." });
  await expect(linked).toContainText("Öppen");
  await expect(linked.getByRole("link", { name: /^Ärende \d+$/ })).toBeVisible();
  await reviews.getByText("+ Gör en bedömning").click();
  await expect(reviews).toContainText("Avvikelser det senaste året: 1.");
  await page.getByRole("link", { name: "Till leverantörerna" }).click();
  await expect(row("Stål AB")).toContainText("Avvikelser: 1 det senaste året. Öppna: 1.");
  await expect(row("Stål AB")).toContainText("Godkänd med anmärkning");
  await expect(page.getByText("2 leverantörer. 0 intyg har gått ut, 0 går ut inom 30 dagar och 0 ska bedömas.")).toBeVisible();

  // Guiden ser bedömningen, och Året visar nästa bedömning och intyget.
  await page.goto("/guide/kvalitet");
  await expect(page.getByText("Bedömer ni era viktigaste leverantörer regelbundet, till exempel en gång om året?")).toBeVisible();
  await expect(page.getByText("Appen ser att era viktiga leverantörer är bedömda det senaste året.")).toBeVisible();
  await page.goto("/year");
  await expect(main).toContainText("Bedömning: Stål AB");
  await expect(main).toContainText("ISO 9001-certifikat: Stål AB");

  // Allt står i ändringsloggen.
  await page.goto("/log");
  for (const text of ["Lade till leverantören Stål AB", "Lade till ISO 9001-certifikat för Stål AB", "Ändrade ISO 9001-certifikat för Stål AB", "Bedömde Stål AB: godkänd med anmärkning"]) await expect(page.getByText(text, { exact: true }).first()).toBeVisible();

  // Utan modulen Avvikelser finns ingenting om avvikelser på leverantören.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Avvikelser" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Avvikelser" })).toBeVisible();
  await page.goto(supplierUrl);
  await expect(page.getByRole("heading", { name: "Stål AB", level: 1 })).toBeVisible();
  await expect(about).toHaveCount(0);
  await page.goto("/suppliers");
  await expect(row("Stål AB")).not.toContainText("Avvikelser");
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Avvikelser" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Avvikelser" })).toBeVisible();

  // En avstängd modul syns inte, och dess sidor finns inte. Fältet på avvikelsen finns inte heller, och
  // guiden ställer inte frågan. Det som är sparat ligger kvar.
  await page.getByRole("switch", { name: "Stäng av Leverantörer" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Leverantörer" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Leverantörer", exact: true })).toHaveCount(0);
  for (const path of ["/suppliers", new URL(supplierUrl).pathname]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  }
  await page.goto(reportUrl);
  await expect(page.getByRole("heading", { name: /^Ärende \d+$/, level: 1 })).toBeVisible();
  await expect(report.locator("dl")).not.toContainText("Stål AB");
  await expect(report.getByText("Vad gäller ärendet?")).toHaveCount(0);
  await page.goto("/guide/kvalitet");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Bedömer ni era viktigaste leverantörer regelbundet")).toHaveCount(0);
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Leverantörer" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Leverantörer" })).toBeVisible();
  await page.goto(reportUrl);
  await expect(report.locator("dl")).toContainText("LeverantörStål AB");

  // Den som inte används längre visas inte i listan och går inte att välja på en avvikelse, men finns kvar.
  await page.goto(supplierUrl);
  await page.getByRole("button", { name: "Används inte längre", exact: true }).click();
  await expect(page.getByRole("button", { name: "Används igen" })).toBeVisible();
  await page.getByRole("link", { name: "Till leverantörerna" }).click();
  await expect(page.getByText("1 leverantör. 0 intyg har gått ut, 0 går ut inom 30 dagar och 0 ska bedömas.")).toBeVisible();
  await expect(list.getByRole("link", { name: "Stål AB" })).toHaveCount(0);
  await page.getByRole("link", { name: "Visa även de som inte används" }).click();
  await expect(row("Stål AB")).toContainText("Används inte");
  await page.goto("/reports/new");
  await expect(page.locator("#rep-subject-suppliers").locator("option")).toHaveText(["Ingen leverantör", "Kontorsvaror AB"]);
});

test("demon har leverantörer, och rollerna styr vad som går att göra", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Leverantörer", exact: true }).click();
  await expect(page.getByText("4 leverantörer. 0 intyg har gått ut, 1 går ut inom 30 dagar och 0 ska bedömas.")).toBeVisible();
  // Inget har gått ut och ingen bedömning är försenad i demon: ingen siffra i menyn.
  await expect(nav(page).getByRole("link", { name: "Leverantörer", exact: true })).toHaveText("Leverantörer");
  const list = page.getByRole("region", { name: "Leverantörer", exact: true });
  const row = (name: string) => list.getByRole("listitem").filter({ hasText: name });
  await expect(row("Stålgrossisten Norr AB")).toContainText("Viktig");
  await expect(row("Stålgrossisten Norr AB")).toContainText("Godkänd med anmärkning");
  // En av demons avvikelser gäller leverantören.
  await expect(row("Stålgrossisten Norr AB")).toContainText("Avvikelser: 1 det senaste året. Öppna: 1.");
  await expect(row("Ytbehandling i Umeå AB")).toContainText("1 intyg går ut snart");
  await expect(row("Verktygsbolaget")).not.toContainText("Inte bedömd");
  await expect(page.getByText("+ Ny leverantör")).toBeVisible();
  await list.getByRole("link", { name: "Stålgrossisten Norr AB" }).click();
  const reviews = page.getByRole("region", { name: "Bedömningar", exact: true });
  await expect(reviews.getByRole("listitem").filter({ hasText: "Två leveranser med fel mått under året." })).toContainText("Fungerar inte");
  await page.getByRole("region", { name: "Avvikelser", exact: true }).getByRole("link", { name: /^Ärende \d+$/ }).click();
  await expect(page.getByRole("region", { name: "Rapporten", exact: true }).locator("dl")).toContainText("LeverantörStålgrossisten Norr AB");

  // Personalen lägger in intyg och bedömer, men ändrar inte registret.
  await openDemo(page, "staff");
  await page.goto("/suppliers");
  await expect(page.getByText("+ Ny leverantör")).toHaveCount(0);
  await list.getByRole("link", { name: "Stålgrossisten Norr AB" }).click();
  await expect(page.getByText("+ Gör en bedömning")).toBeVisible();
  await expect(page.getByText("+ Lägg till ett intyg eller avtal")).toBeVisible();
  await expect(page.getByText("Ändra uppgifterna")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Används inte längre" })).toHaveCount(0);

  // Läsaren ser allt men kan inte ändra något.
  await openDemo(page, "reader");
  await page.goto("/suppliers");
  await list.getByRole("link", { name: "Stålgrossisten Norr AB" }).click();
  await expect(page.getByRole("region", { name: "Intyg och avtal", exact: true })).toContainText("ISO 9001-certifikat");
  await expect(page.getByText("+ Gör en bedömning")).toHaveCount(0);
  await expect(page.getByText("Ändra eller förnya")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Rapportera en avvikelse" })).toHaveCount(0);
});
