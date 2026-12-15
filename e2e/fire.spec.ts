import { expect, test } from "@playwright/test";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Brandskyddet (docs/brandskydd.md) och anmälan till Arbetsmiljöverket på en avvikelse (docs/avvikelser.md).
// Det första testet lägger upp ett eget företag, så att demons handlingsplan inte ändras.

test("brandskyddet: så har vi det, en utrymningsövning, och en allvarlig avvikelse anmäls", async ({ page }) => {
  const company = unique(page, "Brandföretaget");
  await newCompany(page, { company, admin: "Bea Brand" });
  await nav(page).getByRole("link", { name: "Brandskydd", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Brandskydd", level: 1 })).toBeVisible();
  await expect(page.getByText("0 av 5 delar är ifyllda.")).toBeVisible();
  const part = (name: string) => page.getByRole("region", { name, exact: true });

  // Ansvaret: delat ansvar kräver att det står vem som sköter vad.
  const who = part("Vem ansvarar för brandskyddet?");
  await expect(who).toContainText("Inte ifyllt än.");
  await who.getByText("Fyll i", { exact: true }).click();
  await who.getByLabel("Vi delar på det med hyresvärden").check();
  await who.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(who.getByRole("alert")).toHaveText("Skriv vad ni och hyresvärden sköter var för sig.");
  await who.getByLabel("Vem sköter vad?").fill("Hyresvärden sköter larmet och släckarna. Vi sköter resten.");
  await who.getByLabel("Hyresvärden, och hur ni når dem (frivilligt)").fill("Lindens Fastigheter");
  await who.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(who).toContainText("Ansvaret är delat med hyresvärden.");
  await expect(who).toContainText("Hyresvärd: Lindens Fastigheter");
  await expect(who.getByText("Ifyllt", { exact: true })).toBeVisible();

  // Reglerna börjar med ett förslag, som går att ändra.
  const rules = part("Regler för det som kan orsaka brand");
  await rules.getByText("Fyll i", { exact: true }).click();
  await expect(rules.getByLabel("Reglerna")).toHaveValue(/Batterier laddas på den bestämda platsen/);
  await rules.getByLabel("Reglerna").fill("Svetsning bara i svetshallen.\nBatterier laddas vid laddstationen.");
  await rules.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(rules).toContainText("Svetsning bara i svetshallen.");

  // Utrustningen, återsamlingsplatsen och utbildningen.
  const equipment = part("Utrustningen");
  await equipment.getByText("Fyll i", { exact: true }).click();
  await equipment.getByLabel("Var finns utrustningen?").fill("Släckare vid entrén och i svetshallen.");
  await equipment.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(equipment.getByText("Ifyllt", { exact: true })).toBeVisible();
  const assembly = part("Återsamlingsplatsen");
  await assembly.getByText("Fyll i", { exact: true }).click();
  await assembly.getByLabel("Var samlas ni?").fill("Vid flaggstången.");
  await assembly.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(assembly).toContainText("Vid flaggstången.");
  const training = part("Brandskyddsutbildningen");
  await training.getByText("Fyll i", { exact: true }).click();
  await training.getByLabel("Senaste utbildningen").fill("2026-03-10");
  await training.getByLabel("Vem höll den, och vilka var med? (frivilligt)").fill("Räddningstjänsten");
  await training.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(training).toContainText("Senast 10 mars. Nästa senast 10 mars 2029.");
  await page.reload();
  await expect(page.getByText("5 av 5 delar är ifyllda.")).toBeVisible();
  // Kontrollen görs under Kontroller, som är på i paketet.
  await expect(part("Kontrollen av brandskyddet").getByRole("link", { name: "Till kontrollerna" })).toBeVisible();

  // En utrymningsövning: när och hur många krävs. En åtgärd hamnar i handlingsplanen.
  await part("Utrymningsövningar").getByRole("link", { name: "Öppna övningarna" }).click();
  await expect(page.getByRole("heading", { name: "Utrymningsövningar", level: 1 })).toBeVisible();
  await expect(page.getByText("Ingen övning är registrerad än.").first()).toBeVisible();
  await page.getByLabel("Hur många var med?").fill("14");
  await page.getByLabel("Minuter").fill("2");
  await page.getByLabel("Sekunder").fill("40");
  await page.getByLabel("Hur gick övningen till? (frivilligt)").fill("Oanmäld, under lunchen.");
  for (const label of ["Larmet eller varningen nådde alla", "Utrymningsvägarna var fria och gick att använda", "Alla räknades in vid återsamlingsplatsen"]) await page.getByLabel(label).check();
  await page.getByLabel("Vad ska bli bättre? (frivilligt)").fill("Dörren till lagret stod öppen.");
  await page.getByLabel("En åtgärd till handlingsplanen (frivilligt)").fill("Sätt upp en skylt på lagerdörren");
  await page.getByRole("button", { name: "Spara övningen" }).click();
  const drill = page.getByRole("region", { name: "Hållna övningar" }).getByRole("listitem").filter({ hasText: "14 personer" });
  await expect(drill).toContainText("14 personer · 2 min 40 s tills alla var ute · Oanmäld, under lunchen.");
  await expect(drill.getByRole("listitem").filter({ hasText: "Larmet eller varningen nådde alla" })).toContainText("Fungerade");
  await expect(drill.getByRole("listitem").filter({ hasText: "Dörrarna stängdes efter den sista" })).toContainText("Fungerade inte");
  await expect(drill).toContainText("Registrerad av Bea Brand.");
  await drill.getByRole("link", { name: "Blev en åtgärd: Sätt upp en skylt på lagerdörren" }).click();
  await expect(page).toHaveURL(/\/plan#a-/);
  const action = page.getByRole("listitem").filter({ hasText: "Sätt upp en skylt på lagerdörren" });
  await expect(action).toContainText("Dörren till lagret stod öppen.");
  await expect(action.getByRole("link", { name: "Brandskydd" })).toBeVisible();

  // Guiden ser ansvaret, reglerna och övningen. Året visar nästa övning och nästa utbildning.
  await page.goto("/guide/brandskydd");
  await expect(page.getByText("Appen ser en övning eller utbildning de senaste tre åren.")).toBeVisible();
  await expect(page.getByText("Appen ser att reglerna är skrivna.")).toBeVisible();
  await page.goto("/guide/ansvar");
  await expect(page.getByText("Appen ser att det står vem som ansvarar för brandskyddet.")).toBeVisible();
  await page.goto("/year");
  await expect(page.getByRole("main")).toContainText("Utrymningsövning");
  await expect(page.getByRole("main")).toContainText("Brandskyddsutbildning");

  // Utskriften är det systematiska brandskyddsarbetet som dokument.
  await page.goto("/fire/print");
  const doc = page.getByRole("article");
  await expect(doc.getByRole("heading", { name: "Systematiskt brandskyddsarbete", level: 2 })).toBeVisible();
  await expect(doc).toContainText("Hyresvärden sköter larmet och släckarna. Vi sköter resten.");
  await expect(doc).toContainText("Svetsning bara i svetshallen.");
  await expect(doc).toContainText("14 personer · 2 min 40 s tills alla var ute");
  await expect(doc).toContainText("Fungerade inte: Någon kontrollerade att alla lokaler var tomma");

  // En avvikelse: var det allvarligt? Då ska den anmälas till Arbetsmiljöverket, och det brådskar.
  await page.goto("/reports/new");
  await page.getByLabel("Vad har hänt?").fill("En pall föll från hyllan, precis bredvid en person.");
  await page.getByRole("button", { name: "Lägg in ärendet" }).click();
  // Vänta på ärendets egen sida: adressen till formuläret (/reports/new) ser likadan ut för ett mönster.
  await expect(page.getByRole("heading", { name: /^Ärende \d+$/, level: 1 })).toBeVisible();
  const reportUrl = page.url();
  const av = page.getByRole("region", { name: "Arbetsmiljöverket" });
  await expect(av).toContainText("Var det en allvarlig olycka eller ett allvarligt tillbud?");
  await av.getByRole("button", { name: "Ja, allvarligt" }).click();
  await expect(av).toContainText("Anmäl till Arbetsmiljöverket utan dröjsmål, helst samma dag");
  await expect(av.getByRole("link", { name: "Anmäl på anmalarbetsskada.se" })).toHaveAttribute("href", "https://anmalarbetsskada.se");
  await page.goto("/overview");
  const todo = page.getByRole("region", { name: "Gör det här först" });
  await expect(todo.getByRole("listitem").first()).toContainText("ska anmälas till Arbetsmiljöverket");
  await expect(todo.getByRole("listitem").first()).toContainText("Brådskar");
  await page.goto(reportUrl);
  await av.getByLabel("Arbetsmiljöverkets ärendenummer (frivilligt)").fill("AV 2026/123");
  await av.getByRole("button", { name: "Anmäld till Arbetsmiljöverket" }).click();
  await expect(av.getByText(/^Anmäld till Arbetsmiljöverket (i dag|\d)/)).toBeVisible();
  await expect(av).toContainText("Ärendenummer: AV 2026/123");
  await page.goto("/overview");
  await expect(todo).not.toContainText("Arbetsmiljöverket");
  // Bedömningen går att göra om: då tas anmälan bort.
  await page.goto(reportUrl);
  await av.getByRole("button", { name: "Ändra bedömningen" }).click();
  await av.getByRole("button", { name: "Nej, inte allvarligt" }).click();
  await expect(av).toContainText("Inte allvarlig. Den behöver inte anmälas till Arbetsmiljöverket.");

  // Utan modulen Arbetsmiljö visas inte frågan om Arbetsmiljöverket alls.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Arbetsmiljö" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Arbetsmiljö" })).toBeVisible();
  await page.goto(reportUrl);
  await expect(page.getByRole("heading", { name: /^Ärende \d+$/, level: 1 })).toBeVisible();
  await expect(av).toHaveCount(0);

  // Allt står i ändringsloggen.
  await page.goto("/log");
  for (const text of ["Registrerade en utrymningsövning", "Började fylla i brandskyddet"]) await expect(page.getByText(text, { exact: true }).first()).toBeVisible();

  // Ett avstängt brandskydd syns inte, och dess sidor finns inte. Det som är sparat ligger kvar.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Brandskydd" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Brandskydd" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Brandskydd", exact: true })).toHaveCount(0);
  for (const path of ["/fire", "/fire/drills", "/fire/print"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  }
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Brandskydd" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Brandskydd" })).toBeVisible();
  await page.goto("/fire");
  await expect(page.getByText("5 av 5 delar är ifyllda.")).toBeVisible();
});

test("demon har brandskyddet ifyllt, och rollerna styr vad som går att göra", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Brandskydd", exact: true }).click();
  await expect(page.getByText("5 av 5 delar är ifyllda.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Vem ansvarar för brandskyddet?", exact: true })).toContainText("Hos oss: Johan Berg");
  await expect(page.getByRole("region", { name: "Utrymningsövningar", exact: true })).toContainText("Planerad");
  // Inget är försenat i demon: ingen siffra i menyn.
  await expect(nav(page).getByRole("link", { name: "Brandskydd", exact: true })).toHaveText("Brandskydd");
  await page.goto("/fire/drills");
  const drill = page.getByRole("region", { name: "Hållna övningar" }).getByRole("listitem").filter({ hasText: "11 personer" });
  await expect(drill).toContainText("2 min 45 s tills alla var ute");
  await expect(drill.getByRole("listitem").filter({ hasText: "Dörrarna stängdes efter den sista" })).toContainText("Fungerade inte");

  // Personalen får registrera en övning, men bara den ansvariga ändrar hur ni har det.
  await openDemo(page, "staff");
  await page.goto("/fire");
  await expect(page.getByText("Ändra", { exact: true })).toHaveCount(0);
  await page.goto("/fire/drills");
  await expect(page.getByText("+ Registrera en övning")).toBeVisible();

  // Läsaren ser allt men kan inte registrera något.
  await openDemo(page, "reader");
  await page.goto("/fire/drills");
  await expect(page.getByText("+ Registrera en övning")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Hållna övningar" })).toContainText("11 personer");
});
