import { expect, test, type Browser, type Page } from "@playwright/test";
import { nav, newCompany, unique } from "./helpers";

// Paketet Förskola (docs/forskola.md): en förskola läggs upp med sina moduler, guidens frågor, gårdskontrollen,
// krisplanens rutiner och kravlistan inför tillsyn. Appen sparar inga uppgifter om barn: den varnar när något
// i en rapport ser ut som ett barns namn, och kan byta det mot barn A.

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

test("en förskola: guiden, gårdskontrollen, krisplanen, kravlistan inför tillsyn och spärren mot barns namn", async ({ page, browser }) => {
  const company = unique(page, "Förskolan Solrosen");
  await newCompany(page, { company, admin: "Rut Rektor", pack: "Förskola" });
  const main = page.getByRole("main");
  // Förskolans moduler är på från början: inte kökets loggar och allergener, och inte verkstadens utrustning.
  for (const name of ["Kom igång", "Avvikelser", "Kontroller", "Risker", "Arbetsmiljö", "Brandskydd", "Krisplan", "Kompetens", "Revision", "Dokument", "Året"]) await expect(nav(page).getByRole("link", { name, exact: true })).toBeVisible();
  for (const name of ["Loggar", "Allergener", "Leveranser", "Utrustning"]) await expect(nav(page).getByRole("link", { name, exact: true })).toHaveCount(0);

  // Guiden har förskolans frågor, i sju områden.
  await nav(page).getByRole("link", { name: "Kom igång", exact: true }).click();
  await expect(page.getByText("Frågorna kommer från paketet Förskola.")).toBeVisible();
  const areas = page.getByRole("region", { name: "Områden" }).getByRole("listitem");
  await expect(areas).toHaveCount(7);
  await expect(areas.nth(5)).toContainText("Barnens trygghet");
  await page.goto("/guide/barnens-trygghet");
  await expect(page.getByText("Finns en rutin för vad ni gör om ett barn försvinner?")).toBeVisible();
  await expect(page.getByText("Vet personalen vad de gör när ett barn kan ha blivit kränkt, och när rektorn ska få veta?")).toBeVisible();

  // Gårdskontrollen läggs upp från förslaget, en gång i veckan.
  await page.goto("/checks/new");
  const templates = page.getByRole("navigation", { name: "Börja från ett förslag" });
  await expect(templates.getByRole("link")).toHaveText(["Tom checklista", "Brandskyddskontroll", "Gårdskontroll"]);
  await templates.getByRole("link", { name: "Gårdskontroll" }).click();
  await expect(page.getByLabel("Vad ska kontrolleras")).toHaveValue("Gårdskontroll");
  await expect(page.getByLabel("Hur ofta")).toHaveValue("w1");
  await page.getByRole("button", { name: "Lägg upp checklistan" }).click();
  await expect(page.getByRole("heading", { name: "Gårdskontroll", level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Uppgifter" }).locator("ol li")).toHaveCount(14);

  // Riskbedömningen och krisplanen är förskolans.
  await page.goto("/risks");
  await expect(page.getByText("0 av 49 frågor är besvarade. Inga risker än.")).toBeVisible();
  await expect(main).toContainText("Lyft och arbetsställningar");
  await page.goto("/crisis");
  await expect(page.getByRole("region", { name: "Vad har hänt?" }).locator("summary")).toHaveText(["Ett barn saknas", "Det brinner", "En allvarlig olycka eller akut sjukdom", "Hot eller våld", "Dödsfall eller svår sjukdom"]);
  await expect(page.getByRole("region", { name: "Telefonlista" })).toContainText("Spara inga nummer till vårdnadshavare här. De står på närvarolistan, på papper.");

  // Kravlistan inför tillsyn finns från början, och säger var det står.
  await nav(page).getByRole("link", { name: "Revision", exact: true }).click();
  const cards = page.getByRole("region", { name: "Kravlistor" }).getByRole("listitem");
  await expect(cards).toHaveCount(2);
  await expect(cards.filter({ hasText: "Inför tillsyn" })).toContainText("av 20 krav i ordning");
  await cards.filter({ hasText: "Inför tillsyn" }).getByRole("link", { name: "Öppna listan" }).click();
  await expect(page.locator("#forskola-plan")).toContainText("Skollagen 6 kap. 8 §");
  await expect(page.locator("#forskola-krisplan")).toContainText("Krisplan: Krisplanen är inte fastställd.");
  await expect(page.locator("#forskola-ovk")).toContainText("OVK, vart tredje år");

  // En plats med QR-kod, och en rapport utan inloggning.
  await page.goto("/settings/places");
  await page.getByLabel("Platsens namn").fill("Gården");
  await page.getByRole("button", { name: "Lägg till platsen" }).click();
  await expect(main.getByRole("textbox", { name: "Byt namn: Gården" })).toBeVisible();
  const address = await qrAddress(page, "Gården");
  const phone = await visitor(browser);
  await phone.goto(address);
  // Platsen har två val i en förskola: avvikelsen och kränkningen (e2e/abuse.spec.ts).
  await expect(phone.getByRole("link", { name: "Ett barn har blivit kränkt" })).toBeVisible();
  await phone.getByRole("link", { name: "Rapportera en avvikelse" }).click();
  const form = phone.getByRole("main");
  // Förskolan har egna sorter av rapporter (e2e/report-sorts.spec.ts).
  await form.getByText("Ett barn har skadat sig", { exact: true }).click();
  await expect(form).toContainText("Skriv inga namn på barn och ta inga bilder på barn. Skriv barn A och barn B.");
  const text = phone.getByLabel("Vad har hänt?");
  const guard = form.getByRole("status");
  // Något som ser ut som ett förnamn ger en varning, och ett tryck byter namnen. Samma namn får samma bokstav.
  await text.fill("Kalle ramlade från gungan och Alva tröstade. Kalles knä blöder.");
  await expect(guard).toContainText("”Kalle”, ”Alva” ser ut som ett namn. Är det ett barn? Skriv barn A i stället. Är det en vuxen kan namnet stå kvar.");
  await guard.getByRole("button", { name: "Byt till barn A, barn B" }).click();
  await expect(text).toHaveValue("Barn A ramlade från gungan och barn B tröstade. Barn A:s knä blöder.");
  await expect(guard).toHaveCount(0);
  // Vanliga ord som också är namn ger ingen varning, och den som rapporterar får stå med sitt eget namn.
  await phone.getByLabel("Ditt namn").fill("Hugo Berg");
  await text.fill("Barn A ramlade från gungan. Hugo och jag tröstade och läste en saga.");
  await phone.waitForTimeout(900);
  await expect(guard).toHaveCount(0);
  // En vuxens namn får stå kvar: appen frågar en gång, och skickar andra gången.
  await text.fill("Barn A ramlade från gungan. Elsa i köket hämtade plåster.");
  await expect(guard).toContainText("”Elsa” ser ut som ett namn.");
  await phone.getByRole("button", { name: "Skicka" }).click();
  await expect(form.getByRole("alert")).toHaveText("Det står kvar något som ser ut som ett namn. Ska det stå kvar? Tryck en gång till.");
  await phone.getByRole("button", { name: "Skicka" }).click();
  await expect(form.getByRole("status")).toContainText("Tack");
  await phone.context().close();

  // I appen står rapporten som den skickades, och samma spärr finns när man rapporterar inloggad.
  await page.goto("/reports");
  await expect(main).toContainText("Barn A ramlade från gungan. Elsa i köket hämtade plåster.");
  await page.goto("/reports/new");
  await expect(main).toContainText("Skriv inga namn på barn och ta inga bilder på barn. Skriv barn A och barn B.");
  await page.locator("#rep-text").fill("Mohammeds jacka fastnade i grinden.");
  await expect(main.getByRole("status")).toContainText("”Mohammed” ser ut som ett namn.");
  await main.getByRole("button", { name: "Byt till barn A" }).click();
  await expect(page.locator("#rep-text")).toHaveValue("Barn A:s jacka fastnade i grinden.");
});

test("spärren mot namn finns bara där paketet har den: ett kök får en rad om gästerna, men ingen varning", async ({ page, browser }) => {
  await newCompany(page, { company: unique(page, "Kafé Kanel"), admin: "Karin Kock", pack: "Kök" });
  await page.goto("/settings/places");
  await page.getByLabel("Platsens namn").fill("Köket");
  await page.getByRole("button", { name: "Lägg till platsen" }).click();
  await expect(page.getByRole("main").getByRole("textbox", { name: "Byt namn: Köket" })).toBeVisible();
  const address = await qrAddress(page, "Köket");
  const phone = await visitor(browser);
  await phone.goto(`/r/${address.split("/").pop()}`);
  const form = phone.getByRole("main");
  await expect(form).toContainText("Skriv inga namn eller telefonnummer till gäster.");
  await phone.getByLabel("Vad har hänt?").fill("Kalle halkade på golvet vid diskbänken.");
  await phone.waitForTimeout(900);
  await expect(form.getByRole("status")).toHaveCount(0);
  await phone.getByRole("button", { name: "Skicka" }).click();
  await expect(form.getByRole("status")).toContainText("Tack");
  await phone.context().close();
});
