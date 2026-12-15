import { expect, test } from "@playwright/test";
import { todayIso } from "../src/core/dates";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Ledningens genomgång (docs/revision.md): dagordningen fylls med siffrorna från appen, besluten blir åtgärder
// i handlingsplanen, och protokollet sparas som det blev. Det första testet lägger upp ett eget företag, så
// att demon inte ändras.

test("ledningens genomgång: siffrorna från appen, besluten till handlingsplanen och protokollet", async ({ page }) => {
  const company = unique(page, "Genomgångsföretaget");
  await newCompany(page, { company, admin: "Lena Ledning" });
  const today = todayIso();
  await nav(page).getByRole("link", { name: "Revision", exact: true }).click();
  const card = page.getByRole("region", { name: "Ledningens genomgång" });
  await expect(card).toContainText("Ingen genomgång är gjord än.");
  await card.getByRole("link", { name: "Öppna genomgången" }).click();
  await expect(page.getByRole("heading", { name: "Ledningens genomgång", level: 1 })).toBeVisible();
  await expect(page.getByText("Här visas protokollen när den första genomgången är gjord.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Beslut från förra genomgången" })).toHaveCount(0);
  const agenda = page.getByRole("region", { name: "Dagordningen" }).getByRole("listitem");
  await expect(agenda).toHaveCount(15);
  await expect(agenda.first()).toContainText("Sedan förra genomgången");
  await expect(agenda.last()).toContainText("Förbättringar");

  // Dagordningen med siffrorna från delarna som är på.
  await page.getByRole("link", { name: "Gör en genomgång" }).click();
  await expect(page.getByRole("heading", { name: "Gör en genomgång", level: 1 })).toBeVisible();
  const points = page.getByTestId("agenda-point");
  await expect(points).toHaveCount(15);
  const point = (title: string) => points.filter({ hasText: title });
  await expect(point("Sedan förra genomgången")).toContainText("Det här är den första genomgången i appen.");
  await expect(point("Sedan förra genomgången")).toContainText("Handlingsplanen: Öppna åtgärder: 0. Ingen är försenad.");
  await expect(point("Avvikelser och åtgärder")).toContainText("Avvikelser: ");
  await expect(point("Revisioner och krav")).toContainText("Systematiskt arbetsmiljöarbete: 1 av 12 krav i ordning. Brister: 9. Att se över: 1. Inte bedömda: 1.");
  // Leverantörer är inte på i paketet Allmänt: då finns inga siffror där. Målen har appen aldrig siffror för.
  await expect(point("Leverantörerna")).toContainText("Appen har inga siffror för den här punkten.");
  await expect(point("Målen")).toContainText("Appen har inga siffror för den här punkten.");
  await expect(page.getByLabel("Vilken dag hölls genomgången?")).toHaveValue(today);

  // För många beslut under en punkt sparas inte, och det som är skrivet står kvar.
  await page.getByLabel("Vilka var med?").fill("Lena Ledning, vd, och Kim Kvalitet");
  await point("Sedan förra genomgången").getByLabel("Vad kom ni fram till?").fill("Första genomgången i appen.");
  await point("Målen").getByLabel("Beslut").fill(Array.from({ length: 9 }, (_, i) => `Beslut ${i + 1}`).join("\n"));
  await page.getByLabel("Slutsats").fill("Arbetssättet fungerar, men arbetsmiljöarbetet behöver komma igång.");
  await page.getByRole("button", { name: "Spara protokollet" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Punkt 5 har för många beslut. Högst 8 under en punkt.");
  await expect(page.getByLabel("Vilka var med?")).toHaveValue("Lena Ledning, vd, och Kim Kvalitet");

  // Två beslut under Målen, skrivna med streck och siffra: de blir två åtgärder.
  const first = `Sätt ett mål för reklamationer ${Date.now() % 10_000}`;
  await point("Målen").getByLabel("Vad kom ni fram till?").fill("Leveranser i tid: 94 procent.");
  await point("Målen").getByLabel("Beslut").fill(`- ${first}\n2. Mät leveranser i tid varje månad`);
  await page.getByRole("button", { name: "Spara protokollet" }).click();
  await expect(page).toHaveURL(/\/compliance\/review\/c[a-z0-9]+$/);

  // Protokollet som det blev: alla punkter, siffrorna från den dagen, anteckningarna och besluten.
  const protocol = page.getByRole("article", { name: "Protokoll" });
  await expect(protocol.getByRole("heading", { name: `Ledningens genomgång ${today}` })).toBeVisible();
  await expect(protocol).toContainText("Närvarande: Lena Ledning, vd, och Kim Kvalitet");
  await expect(protocol).toContainText("Protokollet skrevs av Lena Ledning.");
  const rows = page.getByTestId("protocol-point");
  await expect(rows).toHaveCount(15);
  await expect(rows.first()).toContainText("1. Sedan förra genomgången");
  await expect(rows.first()).toContainText("Det här är den första genomgången i appen.");
  await expect(rows.first()).toContainText("Första genomgången i appen.");
  await expect(rows.nth(1)).toContainText("Inget antecknat.");
  await expect(rows.nth(4)).toContainText("Leveranser i tid: 94 procent.");
  await expect(rows.nth(4).getByRole("listitem")).toHaveText([new RegExp(`^${first}`), /^Mät leveranser i tid varje månad/]);
  await expect(rows.nth(7)).toContainText("Systematiskt arbetsmiljöarbete: 1 av 12 krav i ordning.");
  await expect(protocol).toContainText("Arbetssättet fungerar, men arbetsmiljöarbetet behöver komma igång.");
  await expect(page.getByRole("button", { name: "Skriv ut" })).toBeVisible();

  // Beslutet är en åtgärd i handlingsplanen, med den som skrev protokollet som ansvarig.
  await rows.nth(4).getByRole("link", { name: "I handlingsplanen" }).first().click();
  await expect(page).toHaveURL(/\/plan#a-/);
  const action = page.getByRole("main").getByRole("listitem").filter({ hasText: first });
  await expect(action).toContainText(`Beslut vid ledningens genomgång ${today}, under punkten Målen.`);
  await expect(action).toContainText("Lena Ledning");
  await page.getByRole("button", { name: `Markera som klar: ${first}` }).click();
  await action.getByRole("button", { name: "Markera som klar", exact: true }).click();
  await expect(action).toHaveCount(0);

  // Nästa genomgång är om ett år, och besluten från förra gången visar läget i handlingsplanen.
  await page.goto("/compliance/review");
  await expect(page.getByText(/^Senast .+\. Nästa senast .+\.$/)).toBeVisible();
  const previous = page.getByRole("region", { name: "Beslut från förra genomgången" }).getByRole("listitem");
  await expect(previous).toHaveCount(2);
  await expect(previous.filter({ hasText: first })).toContainText("Klart");
  await expect(previous.filter({ hasText: "Mät leveranser i tid varje månad" })).toContainText("Pågår");
  await expect(page.getByRole("region", { name: "Gjorda genomgångar" }).getByRole("listitem")).toHaveText([/Lena Ledning · Beslut: 2/]);
  // Nästa gång står förra gångens beslut som siffror under första punkten.
  await page.getByRole("link", { name: "Gör en genomgång" }).click();
  await expect(points.first()).toContainText("Beslut förra gången: 2. Klara: 1. Försenade: 0.");
  await expect(points.first()).toContainText("Inte klart: Mät leveranser i tid varje månad");

  // Året visar nästa genomgång, och ändringsloggen säger vad som gjordes.
  await page.goto("/year");
  await expect(page.getByRole("region", { name: "Revision", exact: true }).getByRole("link", { name: "Ledningens genomgång" })).toBeVisible();
  await page.goto("/log");
  await expect(page.getByText(`Gjorde ledningens genomgång ${today}`, { exact: true })).toBeVisible();

  // Är Revision avstängd finns inte sidorna. Protokollet ligger kvar.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Revision" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Revision" })).toBeVisible();
  for (const path of ["/compliance/review", "/compliance/review/new"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  }
  await page.goto("/year");
  await expect(page.getByRole("region", { name: "Revision", exact: true })).toHaveCount(0);
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Revision" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Revision" })).toBeVisible();
  await page.goto("/compliance/review");
  await expect(page.getByRole("region", { name: "Gjorda genomgångar" }).getByRole("listitem")).toHaveCount(1);
});

test("demons genomgång är underlag i ISO-listan, och protokollet läses bara av den ansvariga och läsaren", async ({ page }) => {
  await openDemo(page);
  await page.goto("/compliance");
  const card = page.getByRole("region", { name: "Ledningens genomgång" });
  await expect(card).toContainText(/Senast .+\. Nästa senast .+\./);
  await card.getByRole("link", { name: "Öppna genomgången" }).click();
  // Demons beslut är bara text: de har inget läge.
  const previous = page.getByRole("region", { name: "Beslut från förra genomgången" }).getByRole("listitem");
  await expect(previous).toHaveText(["Sätt ett mål för antalet reklamationer", "Planera introduktionen för den nya montören"]);
  await page.getByRole("region", { name: "Gjorda genomgångar" }).getByRole("link").click();
  const protocol = page.getByRole("article", { name: "Protokoll" });
  await expect(protocol).toContainText("Närvarande: Anna Ek, vd, Johan Berg, verkstadschef, och Lena Holm, skyddsombud.");
  await expect(protocol).toContainText("Två reklamationer, båda om fel antal i leveransen.");
  await expect(protocol).toContainText("Arbetssättet fungerar, och resurserna räcker med en ny montör till hösten.");
  const url = page.url();

  // Kravet om ledningens genomgång i ISO-listan har underlaget, och är i ordning.
  await page.goto("/compliance/iso9001");
  const req = page.locator("#iso9001-genomgang");
  await expect(req).toContainText(/Revision: Ledningens genomgång gjordes .+\. Nästa senast .+\./);
  await expect(req.getByText("I ordning", { exact: true }).first()).toBeVisible();
  // I Året står den en gång, från Revision.
  await page.goto("/year");
  await expect(page.getByRole("link", { name: "Ledningens genomgång" })).toHaveCount(1);

  // Läsaren (en revisor) läser protokollet, men gör ingen genomgång.
  await openDemo(page, "reader");
  await page.goto("/compliance/review");
  await expect(page.getByRole("heading", { name: "Ledningens genomgång", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Gör en genomgång" })).toHaveCount(0);
  await page.goto(url);
  await expect(protocol).toContainText("Arbetssättet fungerar");
  await page.goto("/compliance/review/new");
  await expect(page).toHaveURL(/\/overview$/);

  // Personalen och skyddsombudet ser att genomgången är gjord, men inte protokollet.
  for (const role of ["staff", "safety"] as const) {
    await openDemo(page, role);
    await page.goto("/compliance");
    await expect(card).toContainText(/Senast .+\. Nästa senast .+\./);
    await expect(card).toContainText("Protokollet läses av den ansvariga.");
    await expect(card.getByRole("link")).toHaveCount(0);
    for (const path of ["/compliance/review", url]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/compliance$/);
    }
    await page.goto("/compliance/review/new");
    await expect(page).toHaveURL(/\/overview$/);
  }
});
