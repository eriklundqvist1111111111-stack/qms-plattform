import { expect, test, type Locator, type Page } from "@playwright/test";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Riskbedömningen (docs/risker.md). Det första testet lägger upp ett eget företag, så att demons
// handlingsplan inte ändras (andra tester räknar åtgärderna där).

const BULLER = "Är ljudnivån så låg att ni kan prata med varandra utan att höja rösten?";

function card(page: Page, question: string): Locator {
  return page.getByTestId("risk-card").filter({ hasText: question });
}

/** Väljer ett svar. Ja och Gäller inte oss sparas direkt; Nej öppnar bedömningen. */
async function choose(page: Page, question: string, value: "Ja" | "Nej" | "Gäller inte oss") {
  const c = card(page, question);
  await c.getByRole("button", { name: value, exact: true }).click();
  await expect(c).toHaveAttribute("aria-busy", "false");
  if (value !== "Nej") await expect(c.getByRole("status")).toHaveText("Sparat.");
}

test("riskbedömningen: en hög risk kräver en åtgärd, och genomgången sparas", async ({ page }) => {
  const company = unique(page, "Riskföretaget");
  const email = await newCompany(page, { company, admin: "Rut Risk" });
  await nav(page).getByRole("link", { name: "Risker", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Risker", level: 1 })).toBeVisible();
  await expect(page.getByText("0 av 35 frågor är besvarade. Inga risker än.")).toBeVisible();
  const areas = page.getByRole("region", { name: "Områden" }).getByRole("listitem");
  await expect(areas).toHaveCount(6);
  await expect(areas.first()).toContainText("Inte påbörjat");
  await expect(page.getByText("Riskbedömningen är inte genomgången än.")).toBeVisible();

  // Första området. Ja sparas direkt.
  await page.getByRole("link", { name: "Nästa område: Lokaler och ordning" }).click();
  await expect(page).toHaveURL(/\/risks\/lokaler$/);
  await choose(page, "Är det tillräckligt ljust överallt där ni arbetar och går?", "Ja");

  // Nej är en risk: sannolikhet och konsekvens ger nivån. En hög risk kräver en åtgärd med ansvarig och datum.
  const buller = card(page, BULLER);
  await choose(page, BULLER, "Nej");
  await buller.getByRole("button", { name: "Spara bedömningen" }).click();
  await expect(buller.getByRole("alert")).toHaveText("Välj både hur troligt det är och hur allvarligt det blir.");
  await buller.getByRole("button", { name: "Troligt", exact: true }).click();
  await buller.getByRole("button", { name: "Allvarligt", exact: true }).click();
  await expect(buller.getByText("Hög risk", { exact: true })).toBeVisible();
  await expect(buller.getByText("En hög risk kräver en åtgärd med ansvarig och datum.")).toBeVisible();
  // Åtgärden är förslaget från paketet, och den som fyller i är förvald som ansvarig. Datumet saknas.
  await expect(buller.getByLabel("Vad ska göras?")).toHaveValue("Ta reda på var bullret kommer ifrån och dämpa det, eller använd hörselskydd");
  await buller.getByLabel("Vad består risken i? (frivilligt)").fill("Kapen hörs i hela verkstaden.");
  await buller.getByRole("button", { name: "Spara bedömningen" }).click();
  await expect(buller.getByRole("alert")).toHaveText("En hög risk kräver en åtgärd: skriv vad som ska göras, och välj ansvarig och datum.");
  await buller.getByLabel("Vad ska göras?").fill("Bygg in kapen");
  await buller.getByLabel("Klar senast").fill("2027-03-01");
  await buller.getByRole("button", { name: "Spara bedömningen" }).click();
  await expect(buller.getByRole("status").filter({ hasText: "Sparat." })).toBeVisible();
  await expect(buller.getByText("Åtgärd i handlingsplanen: Bygg in kapen, senast")).toBeVisible();

  // En låg risk behöver ingen åtgärd. Det som inte gäller hoppas över.
  const golv = "Är golv, trappor och gångar hela, fria och inte hala?";
  await choose(page, golv, "Nej");
  await card(page, golv).getByRole("button", { name: "Osannolikt", exact: true }).click();
  await card(page, golv).getByRole("button", { name: "Lindrigt", exact: true }).click();
  await expect(card(page, golv).getByText("Låg risk", { exact: true })).toBeVisible();
  await card(page, golv).getByRole("button", { name: "Spara bedömningen" }).click();
  await expect(card(page, golv).getByRole("status").filter({ hasText: "Sparat." })).toBeVisible();
  await choose(page, "Finns en plats för rast, omklädning och toalett som räcker för alla?", "Gäller inte oss");

  // Läget syns på första sidan, och svaren finns kvar.
  await page.getByRole("link", { name: "Till riskbedömningen" }).first().click();
  await expect(page.getByText("4 av 35 frågor är besvarade. 1 höga, 0 medel och 1 låga risker.")).toBeVisible();
  await expect(areas.first()).toContainText("4 av 6 besvarade");
  await expect(areas.first()).toContainText("1 hög");
  await expect(areas.first()).toContainText("1 låg");
  await expect(areas.first()).toContainText("Påbörjat");

  // Åtgärden ligger i handlingsplanen med riskerna som källa, och översikten säger att bedömningen är påbörjad.
  await page.goto("/plan");
  const action = page.getByRole("listitem").filter({ hasText: "Bygg in kapen" });
  await expect(action).toContainText("Kapen hörs i hela verkstaden.");
  await expect(action).toContainText("Rut Risk");
  await expect(action.getByRole("link", { name: "Risker" })).toBeVisible();
  await expect(action.getByRole("button", { name: "Ta bort" })).toHaveCount(0);
  await page.goto("/overview");
  await expect(page.getByRole("region", { name: "Gör det här först" })).toContainText("Fortsätt riskbedömningen");

  // En egen risk, som inte finns bland frågorna.
  await page.goto("/risks");
  const own = page.getByRole("region", { name: "Egna risker" });
  await expect(own.getByText("Inga egna risker än.")).toBeVisible();
  await own.getByText("+ Lägg till en egen risk").click();
  await own.getByLabel("Vad är risken?").fill("Klämrisk vid kantpressen");
  await own.getByRole("button", { name: "Möjligt", exact: true }).click();
  await own.getByRole("button", { name: "Allvarligt", exact: true }).click();
  await own.getByRole("button", { name: "Lägg till risken" }).click();
  const press = own.getByRole("listitem").filter({ hasText: "Klämrisk vid kantpressen" });
  await expect(press).toContainText("Medelrisk");

  // Genomgången går inte att markera förrän alla frågor är besvarade.
  const review = page.getByRole("region", { name: "Genomgång" });
  await review.getByRole("button", { name: "Riskbedömningen är genomgången" }).click();
  await expect(review.getByRole("alert")).toHaveText("Svara på alla frågor först. 31 är kvar.");
  for (const slug of ["lokaler", "belastning", "maskiner", "kemikalier", "arbetet", "ensam"]) {
    await page.goto(`/risks/${slug}`);
    const cards = page.getByTestId("risk-card");
    for (let i = 0; i < (await cards.count()); i++) {
      const c = cards.nth(i);
      if (await c.getByRole("button", { pressed: true }).count()) continue;
      await c.getByRole("button", { name: "Ja", exact: true }).click();
      await expect(c.getByRole("status")).toHaveText("Sparat.");
    }
  }
  await page.goto("/risks");
  await expect(page.getByText("35 av 35 frågor är besvarade. 1 höga, 1 medel och 1 låga risker.")).toBeVisible();
  await review.getByLabel("Anteckning (frivilligt)").fill("Med skyddsombudet.");
  await review.getByRole("button", { name: "Riskbedömningen är genomgången" }).click();
  await expect(review.getByText(/Senast genomgången .* av Rut Risk\. Ska ses över senast/)).toBeVisible();
  await expect(review.getByText("Planerad")).toBeVisible();
  await expect(review.getByRole("listitem")).toContainText("1 höga, 1 medel och 1 låga risker · Med skyddsombudet.");

  // Guiden ser att det är gjort, och Året visar nästa genomgång.
  await page.goto("/guide/risker");
  await expect(page.getByText("Appen ser att riskbedömningen är genomgången det senaste året.")).toBeVisible();
  await page.goto("/year");
  await expect(page.getByRole("main")).toContainText("Se över riskbedömningen");
  await page.goto("/overview");
  await expect(page.getByRole("region", { name: "Gör det här först" })).not.toContainText("riskbedömningen");

  // Utskriften är den skriftliga riskbedömningen: varje fråga med svar, nivå och åtgärd.
  await page.goto("/risks/print");
  await expect(page.getByRole("heading", { name: "Riskbedömning", level: 2 })).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: BULLER });
  await expect(row).toContainText("Nej");
  await expect(row).toContainText("Hög (3 × 2 = 6)");
  await expect(row).toContainText("Bygg in kapen. Rut Risk, senast");
  await expect(page.getByRole("row").filter({ hasText: "Klämrisk vid kantpressen" })).toContainText("Medel (2 × 2 = 4)");

  // Risken är åtgärdad: svaret ändras till Ja, och åtgärden bockas av.
  await page.goto("/risks/lokaler");
  await choose(page, BULLER, "Ja");
  await page.goto("/plan?show=done");
  await expect(action).toContainText("Besvarat Ja i riskbedömningen.");

  // Den egna risken tas bort.
  await page.goto("/risks");
  await press.getByText("Ändra bedömningen").click();
  page.once("dialog", (d) => d.accept());
  await press.getByRole("button", { name: "Ta bort risken" }).click();
  await expect(press).toHaveCount(0);

  // Allt står i ändringsloggen, med frågornas text.
  await page.goto("/log");
  await expect(page.getByText("Markerade riskbedömningen som genomgången")).toBeVisible();
  await expect(page.getByText('Tog bort risken "Klämrisk vid kantpressen"')).toBeVisible();
  await expect(page.getByText(`Ändrade bedömningen av "${BULLER}"`).first()).toBeVisible();

  // En avstängd modul syns inte, och dess sidor finns inte. Det som är sparat ligger kvar.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Risker" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Risker" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Risker", exact: true })).toHaveCount(0);
  await page.goto("/risks");
  await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  await page.goto("/risks/print");
  await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Risker" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Risker" })).toBeVisible();
  await page.goto("/risks");
  await expect(page.getByText("35 av 35 frågor är besvarade. 0 höga, 0 medel och 1 låga risker.")).toBeVisible();
  expect(email).toContain("@test.invalid");
});

test("demon har en genomgången riskbedömning, och rollerna styr vad som går att göra", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Risker", exact: true }).click();
  await expect(page.getByText("35 av 35 frågor är besvarade. 0 höga, 2 medel och 2 låga risker.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Egna risker" }).getByRole("listitem")).toContainText("Klämrisk vid kantpressen");
  const review = page.getByRole("region", { name: "Genomgång" });
  await expect(review).toContainText("av Anna Ek.");
  await expect(review.getByRole("button", { name: "Riskbedömningen är genomgången" })).toBeVisible();
  // Ingen genomgång är försenad i demon: inget på översikten och ingen siffra i menyn.
  await expect(nav(page).getByRole("link", { name: "Risker", exact: true })).toHaveText("Risker");

  // Personalen får bedöma, men bara den ansvariga markerar genomgången och tar bort egna risker.
  await openDemo(page, "staff");
  await page.goto("/risks");
  await expect(review.getByRole("button", { name: "Riskbedömningen är genomgången" })).toHaveCount(0);
  await page.getByRole("region", { name: "Egna risker" }).getByText("Ändra bedömningen").click();
  await expect(page.getByRole("button", { name: "Spara bedömningen" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ta bort risken" })).toHaveCount(0);

  // Läsaren ser bedömningen men kan inte ändra den.
  await openDemo(page, "reader");
  await page.goto("/risks/lokaler");
  await expect(page.getByText("Du har läsbehörighet: här ser du bedömningen.")).toBeVisible();
  const buller = card(page, BULLER);
  await expect(buller.getByRole("button", { name: "Nej", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(buller.getByRole("button", { name: "Ja", exact: true })).toBeDisabled();
  await expect(buller.getByText("Medelrisk")).toBeVisible();
  await expect(buller.getByRole("button", { name: "Spara bedömningen" })).toHaveCount(0);
  await page.goto("/risks");
  await expect(page.getByText("+ Lägg till en egen risk")).toHaveCount(0);

  // Ett område som inte finns ger sidan Sidan finns inte.
  await page.goto("/risks/finns-inte");
  await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
});
