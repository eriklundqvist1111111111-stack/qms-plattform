import { expect, test, type Page } from "@playwright/test";
import { nav, newCompany, unique } from "./helpers";

// Paketet Kök (docs/kok.md): ett kök läggs upp med egenkontrollens moduler, guidens frågor, loggar med
// livsmedelsreglernas gränser, checklistor som görs varje dag, och kravlistan för livsmedelskontrollen.
// Testet lägger upp ett eget företag, så att demon inte ändras.

const answer = (page: Page, item: string, text: string) => page.getByRole("group", { name: item }).getByText(text, { exact: true }).click();

test("ett kök: guiden, kylen med regelns gräns, en checklista varje dag och kravlistan för livsmedelskontrollen", async ({ page }) => {
  const company = unique(page, "Kafé Kardemumma");
  await newCompany(page, { company, admin: "Karin Kock", pack: "Kök" });
  const main = page.getByRole("main");
  // Kökets moduler är på från början: loggar och leverantörer, men inte utrustning.
  for (const name of ["Kom igång", "Avvikelser", "Kontroller", "Loggar", "Allergener", "Risker", "Arbetsmiljö", "Brandskydd", "Kompetens", "Leverantörer", "Revision", "Dokument", "Året"]) await expect(nav(page).getByRole("link", { name, exact: true })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Utrustning", exact: true })).toHaveCount(0);

  // Guiden har kökets frågor.
  await nav(page).getByRole("link", { name: "Kom igång", exact: true }).click();
  await expect(page.getByText("Frågorna kommer från paketet Kök.")).toBeVisible();
  const areas = page.getByRole("region", { name: "Områden" }).getByRole("listitem");
  await expect(areas).toHaveCount(6);
  await expect(areas.nth(1)).toContainText("Egenkontrollen");
  await page.goto("/guide/egenkontroll");
  await expect(page.getByText("Mäter ni temperaturen i kylar, frysar och varmhållning, och skriver upp den?")).toBeVisible();
  await expect(page.getByText("Appen ser att ni har mätpunkter under Loggar.")).toHaveCount(0);

  // En kyl: sorten fyller i enheten och regelns gräns, och gränsen får inte göras mildare.
  await nav(page).getByRole("link", { name: "Loggar", exact: true }).click();
  await page.locator("#new-point-name").fill("Kylrum 1");
  await page.locator("#new-point-kind").selectOption({ label: "Kyl" });
  await expect(page.locator("#new-point-measure")).toHaveValue("°C");
  await expect(page.locator("#new-point-max")).toHaveValue("8");
  await expect(page.locator("#new-point-every")).toHaveValue("daily");
  await expect(page.getByText("Gränsen för Kyl är en regel: ni kan välja en strängare gräns, men inte en mildare.")).toBeVisible();
  await page.locator("#new-point-max").fill("10");
  await page.getByRole("button", { name: "Lägg till mätpunkten" }).click();
  await expect(main.getByRole("alert")).toHaveText("Gränsen får inte vara mildare än regeln för sorten.");
  // Fisk ska stå kallare: en strängare gräns går bra.
  await page.locator("#new-point-max").fill("4");
  await page.getByRole("button", { name: "Lägg till mätpunkten" }).click();
  const list = page.getByRole("region", { name: "Mätpunkter", exact: true });
  await expect(list.getByRole("listitem").filter({ hasText: "Kylrum 1" })).toContainText("Högst 4 °C · Varje dag");
  // En frys och en varmhållning får sina gränser.
  await page.locator("#new-point-name").fill("Frysen");
  await page.locator("#new-point-kind").selectOption({ label: "Frys" });
  await expect(page.locator("#new-point-max")).toHaveValue("−18");
  await page.getByRole("button", { name: "Lägg till mätpunkten" }).click();
  await expect(list.getByRole("listitem").filter({ hasText: "Frysen" })).toContainText("Högst −18 °C · Varje dag");
  await page.locator("#new-point-name").fill("Varmhållningen");
  await page.locator("#new-point-kind").selectOption({ label: "Varmhållning" });
  await expect(page.locator("#new-point-min")).toHaveValue("60");
  await expect(page.locator("#new-point-max")).toHaveValue("");
  await page.getByRole("button", { name: "Lägg till mätpunkten" }).click();
  await expect(list.getByRole("listitem").filter({ hasText: "Varmhållningen" })).toContainText("Minst 60 °C · Varje dag");

  // För varmt i kylen: valen för vad man gjorde är kökets egna.
  await page.getByRole("link", { name: "Logga mätvärden" }).click();
  await page.getByLabel("Kylrum 1 (°C)").fill("7");
  await expect(main.getByRole("alert")).toHaveText("Utanför gränsen (högst 4 °C). Välj vad du gjorde.");
  await expect(page.getByLabel("Vad gjorde du?").getByRole("option")).toHaveText(["Välj", "Flyttade maten till en annan kyl", "Slängde maten", "Kontrollerade maten: den är okej", "Mäter igen snart"]);
  await page.getByLabel("Vad gjorde du?").selectOption({ label: "Flyttade maten till en annan kyl" });
  await page.getByLabel("Frysen (°C)").fill("-20");
  await page.getByLabel("Varmhållningen (°C)").fill("65");
  await page.getByRole("button", { name: "Spara mätvärdena" }).click();
  await expect(main.getByRole("status")).toContainText("Sparade mätvärden: 3.");
  await expect(main.getByRole("status")).toContainText("Utanför gränsen: 1.");
  // Guiden ser nu att temperaturerna mäts.
  await page.goto("/guide/egenkontroll");
  await expect(page.getByText("Appen ser att ni har mätpunkter under Loggar.")).toBeVisible();

  // Checklistan Öppna köket görs varje dag. När den är gjord är nästa gång i morgon.
  await page.goto("/checks/new");
  const templates = page.getByRole("navigation", { name: "Börja från ett förslag" });
  for (const name of ["Öppna köket", "Stänga köket", "Städning varje dag", "Städning varje vecka", "Städning varje månad", "Kontroll av brandskyddet", "Skyddsrond i köket"]) await expect(templates.getByRole("link", { name })).toBeVisible();
  await templates.getByRole("link", { name: "Öppna köket" }).click();
  await expect(page.getByLabel("Vad ska kontrolleras")).toHaveValue("Öppna köket");
  await expect(page.getByLabel("Hur ofta")).toHaveValue("d1");
  await page.getByRole("button", { name: "Lägg upp checklistan" }).click();
  await expect(page.getByRole("heading", { name: "Öppna köket", level: 1 })).toBeVisible();
  const details = page.getByRole("region", { name: "Uppgifter" });
  await expect(details).toContainText("Varje dag");
  await expect(details.locator("ol li")).toHaveCount(5);
  await page.getByRole("link", { name: "Gör kontrollen" }).click();
  for (const item of ["Temperaturen i kylar och frysar är loggad", "Händerna är tvättade och arbetskläderna rena", "Diskmaskinen är på och har rätt temperatur", "Tvål och pappershanddukar finns vid handfaten", "Datum på öppnade förpackningar är kontrollerade"]) await answer(page, item, "OK");
  await page.getByRole("button", { name: "Spara kontrollen" }).click();
  await expect(page).toHaveURL(/\/checks\/runs\//);
  await page.goto("/checks");
  await expect(main.getByRole("listitem").filter({ hasText: "Öppna köket" })).toContainText("I morgon");
  // Det som görs varje dag står inte i Året.
  await page.goto("/year");
  await expect(main.getByRole("link", { name: "Öppna köket" })).toHaveCount(0);

  // Kravlistan för livsmedelskontrollen finns från början, och kravet om temperaturer har underlaget från loggarna.
  await nav(page).getByRole("link", { name: "Revision", exact: true }).click();
  const cards = page.getByRole("region", { name: "Kravlistor" }).getByRole("listitem");
  await expect(cards).toHaveCount(2);
  await expect(cards.filter({ hasText: "Egenkontroll för livsmedel" })).toContainText("av 17 krav i ordning");
  await cards.filter({ hasText: "Egenkontroll för livsmedel" }).getByRole("link", { name: "Öppna listan" }).click();
  await expect(page.getByText("Källa: Förordning (EG) nr 852/2004 om livsmedelshygien")).toBeVisible();
  const req = (key: string) => page.locator(`#livsmedel-${key}`);
  await expect(req("temperatur")).toContainText("Bil. II kap. IX p. 5");
  await expect(req("temperatur")).toContainText("Loggar: Mätpunkter: 3. Utanför gränsen: 1.");
  await expect(req("temperatur").getByText("Brist", { exact: true }).first()).toBeVisible();
  await expect(req("rengoring")).toContainText("Kontroller: ");
  await expect(req("skadedjur").getByText("Inte bedömt", { exact: true })).toBeVisible();

  // Riskbedömningen har kökets frågor.
  await page.goto("/risks");
  await expect(page.getByText("0 av 43 frågor är besvarade. Inga risker än.")).toBeVisible();
  await expect(main).toContainText("Brännskador, knivar och maskiner");

  // Sist: kylen är kall igen, så att åtgärden bockas av. GitHub kör databastesterna på samma databas
  // efteråt, och en öppen åtgärd som brådskar skulle komma med i deras påminnelser.
  await page.goto("/logs/log");
  await page.getByLabel("Kylrum 1 (°C)").fill("3");
  await page.getByRole("button", { name: "Spara mätvärdena" }).click();
  await expect(main.getByRole("status")).toContainText("Sparade mätvärden: 1.");
  await page.goto("/plan");
  await expect(main.getByRole("listitem").filter({ hasText: "Kontrollera Kylrum 1" })).toHaveCount(0);
});
