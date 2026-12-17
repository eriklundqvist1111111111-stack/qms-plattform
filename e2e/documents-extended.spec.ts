import { expect, test } from "@playwright/test";
import { demoLink, newCompany, openDemo, unique } from "./helpers";

// Dokument med nivån Utökad (docs/dokument.md): fyra ögon. En ny version är ett utkast, den som skrev lämnar
// det till granskning med sitt lösenord, och en annan ansvarig godkänner med sitt. Först då gäller versionen.

const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });

test("utökade dokument: utkast, granskning, tillbaka, och godkänt av en annan ansvarig", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const email = await newCompany(page, { company: unique(page, "Labbet"), admin: "Rut Rektor" });

  // Med Enkel läggs dokumentet in som förut, med en version som gäller direkt.
  await page.goto("/documents/new");
  await page.getByLabel("ID-nummer").fill("rut-001");
  await page.getByLabel("Titel").fill("Hämtning av prover");
  await page.getByRole("button", { name: "Lägg in dokumentet" }).click();
  await expect(page.getByRole("heading", { name: "Hämtning av prover", level: 1 })).toBeVisible();
  const doc = page.url();
  await expect(page.getByText("+ Registrera en ny version")).toBeVisible();

  // Nivån väljs på modulens kort.
  await page.goto("/settings/modules");
  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Dokument och rutiner" }) });
  await expect(card).toContainText("Fyra ögon: en ny version börjar som ett utkast");
  const level = card.getByRole("radiogroup", { name: "Nivå: Dokument och rutiner" });
  await level.getByRole("radio", { name: "Utökad" }).click();
  await expect(level.getByRole("radio", { name: "Utökad" })).toBeChecked();

  // Nu görs en ny version som ett utkast. Den gällande versionen står kvar.
  await page.goto(doc);
  await expect(page.getByText("+ Registrera en ny version")).toHaveCount(0);
  await page.getByText("+ Ny version (utkast)").click();
  await expect(page.locator("#draft-new-version")).toHaveValue("2");
  await page.locator("#draft-new-reason").fill("Ny leverantör av kärl");
  await page.locator("#draft-new-changes").fill("Avsnitt 3");
  await page.getByRole("button", { name: "Spara utkastet" }).click();
  const pending = page.getByRole("region", { name: "Ny version på väg" });
  await expect(pending).toContainText("Utkast");
  await expect(pending).toContainText("Ny leverantör av kärl");
  await expect(pending).toContainText("Skriven av Rut Rektor");
  const current = page.getByRole("region", { name: "Gällande version" });
  await expect(current).toContainText("1");
  await expect(page.getByText("+ Ny version (utkast)")).toHaveCount(0);
  // Registret visar den gällande versionen, och utkastet bland det som väntar.
  await page.goto("/documents");
  await expect(page.getByRole("region", { name: "Väntar på godkännande" })).toContainText("RUT-001 Hämtning av prover, version 2");
  await expect(page.getByRole("region", { name: "Väntar på godkännande" })).toContainText("Utkast");
  await expect(page.getByRole("row").filter({ hasText: "Hämtning av prover" })).toContainText("RUT-001 · version 1");

  // Den som skrev ändrar utkastet, och lämnar det till granskning med sitt lösenord.
  await page.goto(doc);
  await pending.getByText("Ändra utkastet").click();
  await page.locator("#draft-edit-changes").fill("Avsnitt 3 och 4");
  await pending.getByRole("button", { name: "Spara ändringarna" }).click();
  await expect(pending.locator("dl")).toContainText("Avsnitt 3 och 4");
  await pending.getByLabel("Ditt lösenord").fill("fel-losenord-123");
  await pending.getByRole("button", { name: "Skriv under och lämna till granskning" }).click();
  await expect(pending.locator("p[role=alert]")).toHaveText("Lösenordet stämmer inte.");
  await expect(pending).toContainText("Det finns ingen annan ansvarig som kan godkänna.");
  await pending.getByLabel("Ditt lösenord").fill("testets-losenord-1");
  await pending.getByRole("button", { name: "Skriv under och lämna till granskning" }).click();
  await expect(pending).toContainText("På granskning");
  await expect(pending).toContainText(`Lämnad till granskning ${today()}`);
  // Den som skrev kan inte godkänna själv, och utkastet går inte längre att ändra.
  await expect(pending).toContainText("Du skrev den här versionen, och kan därför inte godkänna den själv.");
  await expect(pending.getByRole("button", { name: "Skriv under och godkänn" })).toHaveCount(0);
  await expect(pending.getByText("Ändra utkastet")).toHaveCount(0);
  await expect(current).toContainText("1");

  // En ansvarig till bjuds in.
  await page.goto("/settings");
  await page.getByText("+ Bjud in en användare").click();
  await page.getByLabel("Namn", { exact: true }).fill("Omar Said");
  await page.getByLabel("E-post", { exact: true }).fill(`omar-${email}`);
  await page.getByLabel("Roll", { exact: true }).selectOption("ADMIN");
  await page.getByRole("button", { name: "Skapa inbjudan" }).click();
  const invite = await page.getByLabel("Länk till inbjudan").inputValue();

  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto(new URL(invite).pathname);
  await p2.getByLabel("Lösenord (minst 12 tecken)").fill("omars-losenord-22");
  await p2.getByLabel("Samma lösenord igen").fill("omars-losenord-22");
  await p2.getByRole("button", { name: "Spara och logga in" }).click();
  await expect(p2).toHaveURL(/\/overview$/);
  // Granskningen står bland det som ska göras först.
  const todo2 = p2.getByRole("region", { name: "Gör det här först" });
  await expect(todo2).toContainText("Godkänn RUT-001 version 2");
  await todo2.getByRole("link", { name: /Godkänn RUT-001 version 2/ }).click();
  const pending2 = p2.getByRole("region", { name: "Ny version på väg" });
  await expect(pending2).toContainText("Avsnitt 3 och 4");

  // Granskaren skickar tillbaka, med en rad om vad som behöver ändras.
  await pending2.getByText("Skicka tillbaka", { exact: true }).click();
  await pending2.getByLabel("Vad behöver ändras?").fill("Avsnitt 4 saknar ansvarig");
  await pending2.getByRole("button", { name: "Skicka tillbaka till den som skrev" }).click();
  await expect(pending2).toContainText("Skickades tillbaka: Avsnitt 4 saknar ansvarig");
  await expect(pending2).toContainText("Utkast");
  await expect(pending2.getByRole("button", { name: "Skriv under och godkänn" })).toHaveCount(0);

  // Den som skrev ser det på översikten, och lämnar in igen.
  await page.goto("/overview");
  await expect(page.getByRole("region", { name: "Gör det här först" })).toContainText("RUT-001 version 2 skickades tillbaka");
  await page.goto(doc);
  await expect(pending).toContainText("Skickades tillbaka: Avsnitt 4 saknar ansvarig");
  await pending.getByLabel("Ditt lösenord").fill("testets-losenord-1");
  await pending.getByRole("button", { name: "Skriv under och lämna till granskning" }).click();
  await expect(pending).toContainText("På granskning");

  // Den andra ansvariga godkänner med sitt lösenord. Då byts den gällande versionen.
  await p2.reload();
  await pending2.getByLabel("Ditt lösenord").fill("omars-losenord-22");
  await pending2.getByRole("button", { name: "Skriv under och godkänn" }).click();
  await expect(pending2).toHaveCount(0);
  const current2 = p2.getByRole("region", { name: "Gällande version" });
  await expect(current2).toContainText(`Skriven av Rut Rektor, ${today()}`);
  await expect(current2).toContainText(`Godkänd av Omar Said, ${today()}`);
  await expect(current2.locator("p").first()).toHaveText("2");
  const history = p2.getByRole("region", { name: "Versioner" });
  await expect(history.getByRole("row").filter({ hasText: "Ersatt" })).toHaveCount(1);
  await expect(p2.getByText("+ Ny version (utkast)")).toBeVisible();
  // Ändringsloggen visar stegen.
  await p2.goto("/log");
  await expect(p2.getByRole("main")).toContainText("Godkände version 2 av RUT-001");
  await expect(p2.getByRole("main")).toContainText("Omar Said skrev under RUT-001 v2 som den som godkände");

  // Ett nytt dokument börjar också som ett utkast, och syns inte i registret förrän det är godkänt.
  await p2.goto("/documents/new");
  await expect(p2.getByLabel("Signerad")).toHaveCount(0);
  await expect(p2.getByRole("main")).toContainText("blir dokumentets första version ett utkast");
  await p2.getByLabel("ID-nummer").fill("pol-001");
  await p2.getByLabel("Titel").fill("Kvalitetspolicy");
  await p2.getByRole("button", { name: "Lägg in dokumentet" }).click();
  await expect(p2.getByRole("heading", { name: "Kvalitetspolicy", level: 1 })).toBeVisible();
  await expect(pending2).toContainText("Nytt dokument");
  await expect(p2.getByRole("region", { name: "Gällande version" })).toHaveCount(0);
  await p2.goto("/documents");
  await expect(p2.getByRole("region", { name: "Väntar på godkännande" })).toContainText("POL-001 Kvalitetspolicy, version 1");
  await expect(p2.getByRole("row").filter({ hasText: "Kvalitetspolicy" })).toHaveCount(0);
  // Utkastet tas bort, och det väntar inget längre.
  await p2.getByRole("link", { name: /POL-001 Kvalitetspolicy/ }).click();
  p2.once("dialog", (d) => d.accept());
  await pending2.getByRole("button", { name: "Ta bort utkastet" }).click();
  await expect(pending2).toHaveCount(0);
  await p2.goto("/documents");
  await expect(p2.getByRole("region", { name: "Väntar på godkännande" })).toHaveCount(0);
  await other.close();
});

test("utökade dokument i demon: underskriften går utan ett riktigt lösenord", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await openDemo(page);
  await page.goto("/settings/modules");
  const level = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Dokument och rutiner" }) }).getByRole("radiogroup", { name: "Nivå: Dokument och rutiner" });
  await level.getByRole("radio", { name: "Utökad" }).click();
  await expect(level.getByRole("radio", { name: "Utökad" })).toBeChecked();
  const other = await browser.newContext();
  try {
    // Personalen skriver ett utkast och lämnar in det. I demon finns inga lösenord att kunna.
    const p2 = await other.newPage();
    await p2.goto(demoLink("staff"));
    await expect(p2).toHaveURL(/\/overview$/);
    await p2.goto("/documents");
    await p2.getByRole("link", { name: "Arbetsmiljöpolicy" }).click();
    await p2.getByText("+ Ny version (utkast)").click();
    await p2.locator("#draft-new-reason").fill("Ny lag");
    await p2.getByRole("button", { name: "Spara utkastet" }).click();
    const pending = p2.getByRole("region", { name: "Ny version på väg" });
    await expect(pending).toContainText("I demon finns inga lösenord");
    await pending.getByLabel("Ditt lösenord").fill("vad som helst");
    await pending.getByRole("button", { name: "Skriv under och lämna till granskning" }).click();
    await expect(pending).toContainText("På granskning");
    // Personalen får inte godkänna. Den ansvariga får det.
    await expect(pending).toContainText("Du skrev den här versionen");
    const doc = p2.url();
    await page.goto(new URL(doc).pathname);
    await expect(page.getByRole("region", { name: "Ny version på väg" }).getByRole("button", { name: "Skriv under och godkänn" })).toBeVisible();
    // Städar: utkastet tas bort, så att demon är som förut.
    p2.once("dialog", (d) => d.accept());
    await pending.getByRole("button", { name: "Ta bort utkastet" }).click();
    await expect(pending).toHaveCount(0);
    await expect(p2.getByRole("region", { name: "Gällande version" })).toContainText("2");
  } finally {
    await other.close();
    await page.goto("/settings/modules");
    await level.getByRole("radio", { name: "Enkel" }).click();
    await expect(level.getByRole("radio", { name: "Enkel" })).toBeChecked();
  }
});

test("utökade dokument: gäller från ett senare datum, läses före det, och utvalda läsare", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const email = await newCompany(page, { company: unique(page, "Verkstaden"), admin: "Rut Rektor" });
  const later = new Date(Date.now() + 10 * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });
  await page.goto("/documents/new");
  await page.getByLabel("ID-nummer").fill("rut-002");
  await page.getByLabel("Titel").fill("Skyddsutrustning");
  await page.getByRole("button", { name: "Lägg in dokumentet" }).click();
  await expect(page.getByRole("heading", { name: "Skyddsutrustning", level: 1 })).toBeVisible();
  const doc = new URL(page.url()).pathname;
  await page.goto("/settings/modules");
  const level = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Dokument och rutiner" }) }).getByRole("radiogroup", { name: "Nivå: Dokument och rutiner" });
  await level.getByRole("radio", { name: "Utökad" }).click();
  await expect(level.getByRole("radio", { name: "Utökad" })).toBeChecked();
  // En ansvarig till, som ska godkänna.
  await page.goto("/settings");
  await page.getByText("+ Bjud in en användare").click();
  await page.getByLabel("Namn", { exact: true }).fill("Omar Said");
  await page.getByLabel("E-post", { exact: true }).fill(`omar-${email}`);
  await page.getByLabel("Roll", { exact: true }).selectOption("ADMIN");
  await page.getByRole("button", { name: "Skapa inbjudan" }).click();
  const invite = await page.getByLabel("Länk till inbjudan").inputValue();
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto(new URL(invite).pathname);
  await p2.getByLabel("Lösenord (minst 12 tecken)").fill("omars-losenord-22");
  await p2.getByLabel("Samma lösenord igen").fill("omars-losenord-22");
  await p2.getByRole("button", { name: "Spara och logga in" }).click();
  await expect(p2).toHaveURL(/\/overview$/);

  // Dokumentet ska kvitteras. Från början av alla, sedan bara av Omar.
  await page.goto(doc);
  const ack = page.getByRole("region", { name: "Kvittens" });
  await ack.getByRole("button", { name: "Personalen ska kvittera" }).click();
  await expect(ack).toContainText("Ska läsas av alla som arbetar här.");
  await expect(ack).toContainText("0 av 2 har kvitterat");
  await ack.getByText("Vem ska läsa?").click();
  await ack.getByRole("radio", { name: "Bara de här personerna" }).check();
  await ack.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(ack.locator("p[role=alert]")).toHaveText("Välj minst en person, eller Alla som arbetar här.");
  await ack.getByRole("checkbox", { name: "Omar Said" }).check();
  await ack.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(ack).toContainText("Ska läsas av: Omar Said.");
  await expect(ack).toContainText("0 av 1 har kvitterat");
  // Rut är inte bland läsarna, och har inget att kvittera.
  await expect(ack.getByRole("button", { name: /Jag har läst/ })).toHaveCount(0);
  // Formuläret står kvar öppet efter sparningen.
  await ack.getByRole("radio", { name: "Alla som arbetar här" }).check();
  await ack.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(ack).toContainText("0 av 2 har kvitterat");

  // En ny version som ska gälla om tio dagar.
  await page.getByText("+ Ny version (utkast)").click();
  await page.locator("#draft-new-reason").fill("Nya handskar");
  await page.locator("#draft-new-from").fill(later);
  await page.getByRole("button", { name: "Spara utkastet" }).click();
  const pending = page.getByRole("region", { name: "Ny version på väg" });
  await expect(pending.locator("dl")).toContainText(later);
  await pending.getByLabel("Ditt lösenord").fill("testets-losenord-1");
  await pending.getByRole("button", { name: "Skriv under och lämna till granskning" }).click();
  await expect(pending).toContainText("På granskning");

  await p2.goto(doc);
  const pending2 = p2.getByRole("region", { name: "Ny version på väg" });
  await pending2.getByLabel("Ditt lösenord").fill("omars-losenord-22");
  await pending2.getByRole("button", { name: "Skriv under och godkänn" }).click();
  // Godkänd, men version 1 gäller till dagen kommer.
  await expect(pending2).toContainText("Godkänd, gäller senare");
  await expect(pending2).toContainText(`Versionen är godkänd och börjar gälla ${later}. Till dess gäller version 1.`);
  await expect(pending2).toContainText("Godkänd av Omar Said");
  await expect(p2.getByRole("region", { name: "Gällande version" }).locator("p").first()).toHaveText("1");
  await expect(p2.getByText("+ Ny version (utkast)")).toHaveCount(0);
  // Den nya versionen ska läsas före dagen: det står på översikten, och det är den som kvitteras.
  await p2.goto("/overview");
  const todo2 = p2.getByRole("region", { name: "Gör det här först" });
  await expect(todo2).toContainText("Läs och kvittera: RUT-002 Skyddsutrustning");
  await expect(todo2).toContainText(`Den nya versionen börjar gälla ${later}. Läs och kvittera före det.`);
  await p2.goto(doc);
  const ack2 = p2.getByRole("region", { name: "Kvittens" });
  await expect(ack2).toContainText(`Version 2 börjar gälla ${later}. Läs och kvittera den före det.`);
  await ack2.getByRole("button", { name: /Jag har läst/ }).click();
  await expect(ack2).toContainText("Du kvitterade version 2");
  await expect(ack2).toContainText("1 av 2 har kvitterat");
  await p2.goto("/documents");
  const waiting = p2.getByRole("region", { name: "Väntar på godkännande" });
  await expect(waiting).toContainText(`Gäller från ${later}`);
  await expect(waiting).toContainText("Godkänd, gäller senare");
  await expect(p2.getByRole("row").filter({ hasText: "Skyddsutrustning" })).toContainText("RUT-002 · version 1");

  // En ansvarig kan ta bort en godkänd version som väntar på sin dag, t.ex. om datumet blev fel.
  await p2.goto(doc);
  p2.once("dialog", (d) => d.accept());
  await pending2.getByRole("button", { name: "Ta bort den godkända versionen" }).click();
  await expect(pending2).toHaveCount(0);
  await expect(p2.getByText("+ Ny version (utkast)")).toBeVisible();
  await other.close();
});

test("utökade dokument: externa dokument, dra in och ta tillbaka, spartid och okontrollerad kopia", async ({ page }) => {
  test.setTimeout(120_000);
  await newCompany(page, { company: unique(page, "Mätlabbet"), admin: "Rut Rektor" });
  // Ett eget dokument läggs in med Enkel, så att det har en gällande version.
  await page.goto("/documents/new");
  await expect(page.getByLabel("Externt dokument")).toHaveCount(0);
  await page.getByLabel("ID-nummer").fill("rut-003");
  await page.getByLabel("Titel").fill("Gamla svarven");
  await page.getByRole("button", { name: "Lägg in dokumentet" }).click();
  await expect(page.getByRole("heading", { name: "Gamla svarven", level: 1 })).toBeVisible();
  const own = new URL(page.url()).pathname;
  await page.goto("/settings/modules");
  const level = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Dokument och rutiner" }) }).getByRole("radiogroup", { name: "Nivå: Dokument och rutiner" });
  await level.getByRole("radio", { name: "Utökad" }).click();
  await expect(level.getByRole("radio", { name: "Utökad" })).toBeChecked();

  // Ett externt dokument får sin version direkt, utan utkast och godkännande.
  await page.goto("/documents/new");
  await expect(page.getByLabel("Signerad")).toHaveCount(0);
  await page.getByLabel("ID-nummer").fill("iso-9001");
  await page.getByLabel("Titel").fill("Ledningssystem för kvalitet");
  await page.getByLabel("Externt dokument").check();
  await page.getByLabel("Utgivare").fill("SIS");
  await page.getByLabel("Version").fill("2015");
  await page.getByLabel("Signerad").fill("2025-03-01");
  await page.getByRole("button", { name: "Lägg in dokumentet" }).click();
  await expect(page.getByRole("heading", { name: "Ledningssystem för kvalitet", level: 1 })).toBeVisible();
  const details = page.getByRole("region", { name: "Uppgifter" });
  await expect(details).toContainText("Externt");
  await expect(details).toContainText("SIS");
  await expect(page.getByRole("region", { name: "Gällande version" }).locator("p").first()).toHaveText("2015");
  await expect(page.getByRole("region", { name: "Ny version på väg" })).toHaveCount(0);
  await expect(page.getByText("+ Ny version (utkast)")).toHaveCount(0);
  // En ny utgåva registreras direkt.
  await expect(page.getByText("Externt dokument: en ansvarig registrerar en ny utgåva direkt.")).toBeVisible();
  await page.getByText("+ Registrera en ny version").click();
  await page.locator("#add-version").fill("2026");
  await page.locator("#add-signed").fill("2026-11-01");
  await page.getByRole("button", { name: "Spara versionen" }).first().click();
  await expect(page.getByRole("region", { name: "Gällande version" }).locator("p").first()).toHaveText("2026");

  // Spartiden: ersatta versioner får en dag de sparas till, och inget har passerat sin tid än.
  await page.goto("/documents/settings");
  const keep = page.getByRole("region", { name: "Hur länge sparas gamla versioner?" });
  await expect(keep.getByLabel("Sparas i")).toHaveValue("0");
  await keep.getByLabel("Sparas i").selectOption({ label: "3 år" });
  await keep.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(keep).toContainText("Inget har passerat sin tid.");
  await page.goto("/documents");
  await expect(page.getByRole("row").filter({ hasText: "Ledningssystem för kvalitet" })).toContainText("Externt");
  await page.getByRole("link", { name: "Ledningssystem för kvalitet" }).click();
  await expect(page.getByRole("region", { name: "Versioner" }).getByRole("row").filter({ hasText: "Ersatt 2026-11-01" })).toContainText("Sparas till 2029-11-01");

  // En utskrift är en okontrollerad kopia. Raden syns bara på papper.
  const copy = page.getByText("Okontrollerad kopia.");
  await expect(copy).toBeHidden();
  await page.emulateMedia({ media: "print" });
  await expect(copy).toBeVisible();
  await expect(page.getByRole("main")).toContainText("ISO-9001 · version 2026");
  await page.emulateMedia({ media: "screen" });

  // Det egna dokumentet dras in, med en orsak och lösenordet.
  await page.goto(own);
  await page.getByText("Dra in dokumentet", { exact: true }).click();
  await page.getByLabel("Varför dras dokumentet in?").fill("Svarven är såld");
  await page.locator("#withdraw-password").fill("fel-losenord-123");
  await page.getByRole("button", { name: "Skriv under och dra in" }).click();
  await expect(page.getByRole("main").locator("p[role=alert]")).toHaveText("Lösenordet stämmer inte.");
  await page.locator("#withdraw-password").fill("testets-losenord-1");
  await page.getByRole("button", { name: "Skriv under och dra in" }).click();
  const gone = page.getByRole("region", { name: "Indraget" });
  await expect(gone).toContainText("av Rut Rektor.");
  await expect(gone).toContainText("Orsak: Svarven är såld");
  await expect(gone).toContainText("Det sparas till");
  // Ett indraget dokument går bara att läsa.
  await expect(page.getByText("Ändra uppgifterna")).toHaveCount(0);
  await expect(page.getByText("+ Ny version (utkast)")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Gällande version" })).toHaveCount(0);
  // Borta ur registret, men kvar bland de ersatta.
  await page.goto("/documents");
  await expect(page.getByRole("row").filter({ hasText: "Gamla svarven" })).toHaveCount(0);
  await page.getByLabel("Visa även ersatta versioner").check();
  await page.getByRole("button", { name: "Sök", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "Gamla svarven" })).toContainText("Indraget");
  // Och det går att ta tillbaka.
  await page.goto(own);
  page.once("dialog", (d) => d.accept());
  await gone.getByRole("button", { name: "Ta tillbaka dokumentet" }).click();
  await expect(gone).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Gällande version" })).toBeVisible();
  await page.goto("/log");
  await expect(page.getByRole("main")).toContainText("Drog in dokumentet RUT-003");
  await expect(page.getByRole("main")).toContainText("Tog tillbaka dokumentet RUT-003");
});
