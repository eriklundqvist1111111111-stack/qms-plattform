import { expect, test, type Browser, type Page } from "@playwright/test";
import { nav, newCompany, unique } from "./helpers";

// Kränkande behandling (docs/krankande-behandling.md): rapporten via QR-koden utan barnens namn, det som ska
// anmälas till huvudmannen och utredas i steg, en händelse som tas om hand i vardagen, och årets plan.
// Testet lägger upp en egen förskola: demon är en verkstad och har inte modulen.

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

test("kränkande behandling: rapporten via QR-koden, anmälan till huvudmannen, utredningen i steg och årets plan", async ({ page, browser }) => {
  const company = unique(page, "Förskolan Trygg");
  await newCompany(page, { company, admin: "Rut Rektor", pack: "Förskola" });
  const main = page.getByRole("main");
  await nav(page).getByRole("link", { name: "Kränkningar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Kränkande behandling", level: 1 })).toBeVisible();
  await expect(page.getByText("Inga öppna ärenden. Planen är inte fastställd.")).toBeVisible();
  // Sidan säger vad personalen gör, och när rektorn ska få veta.
  const rule = page.getByRole("region", { name: "Så gör ni när ett barn kan ha blivit kränkt" });
  await expect(rule.getByRole("listitem")).toHaveCount(4);
  await expect(rule).toContainText("Rektorn ska få veta när det är allvarligt, har hänt flera gånger eller när någon i personalen är inblandad.");
  await expect(rule).toContainText("Lagen säger skyndsamt, utan dagar: tiderna i appen är förslag.");

  // En plats med QR-kod: där går det nu att rapportera både en avvikelse och en kränkning.
  await page.goto("/settings/places");
  await page.getByLabel("Platsens namn").fill("Gården");
  await page.getByRole("button", { name: "Lägg till platsen" }).click();
  await expect(main.getByRole("textbox", { name: "Byt namn: Gården" })).toBeVisible();
  const address = await qrAddress(page, "Gården");
  const code = address.split("/").pop()!;
  const phone = await visitor(browser);
  await phone.goto(address);
  await expect(phone.getByRole("link", { name: "Rapportera en avvikelse" })).toBeVisible();
  await phone.getByRole("link", { name: "Ett barn har blivit kränkt" }).click();
  await expect(phone).toHaveURL(new RegExp(`/t/${code}$`));
  const form = phone.getByRole("main");
  await expect(phone.getByRole("heading", { name: "Ett barn har blivit kränkt", level: 1 })).toBeVisible();
  await expect(form).toContainText("Skriv inga namn på barn och ta inga bilder på barn. Skriv barn A och barn B.");
  const send = phone.getByRole("button", { name: "Skicka rapporten" });
  await send.click();
  await expect(form.getByRole("alert")).toHaveText("Skriv vad som har hänt, minst tre tecken.");
  // Barnens namn byts mot barn A och barn B.
  await phone.getByLabel("Vad har hänt?").fill("Kalle har flera gånger knuffat Alva vid gungorna.");
  await form.getByRole("button", { name: "Byt till barn A, barn B" }).click();
  await expect(phone.getByLabel("Vad har hänt?")).toHaveValue("Barn A har flera gånger knuffat barn B vid gungorna.");
  await phone.getByLabel("Det är allvarligt, eller har hänt flera gånger").check();
  await send.click();
  await expect(form.getByRole("alert")).toHaveText("Skriv ditt namn, minst två tecken.");
  await phone.getByLabel("Ditt namn").fill("Kim Kollega");
  await send.click();
  await expect(form.getByRole("status")).toContainText("Tack! Rapporten är skickad.");
  await expect(form.getByRole("status")).toContainText("Rektorn ser den i appen och anmäler den till huvudmannen.");
  // Sidan utan inloggning visar inget om ärendet.
  await expect(form).not.toContainText("ärende 1");

  // Den ansvariga ser vad som ska göras: på översikten, i menyn och i listan.
  await page.goto("/overview");
  const todo = page.getByRole("region", { name: "Gör det här först" });
  await expect(todo).toContainText("Kränkning, ärende 1: anmäl till huvudmannen");
  await expect(nav(page).getByRole("link", { name: /^Kränkningar/ })).toContainText("1 att ta hand om");
  await todo.getByRole("link", { name: /Kränkning, ärende 1/ }).click();
  await expect(page.getByRole("heading", { name: "Ärende 1", level: 1 })).toBeVisible();
  const caseUrl = page.url();
  await expect(main).toContainText(/Rapporterad .+ av Kim Kollega\. Via QR-koden\. Gården/);
  await expect(main).toContainText("Barn A har flera gånger knuffat barn B vid gungorna.");
  await expect(main).toContainText("Ska anmälas och utredas · Allvarligt eller upprepat");
  await expect(page.getByRole("button", { name: "Skriv ut" })).toBeVisible();

  // Steg 1: huvudmannen får veta.
  await page.getByRole("button", { name: "Huvudmannen har fått veta" }).click();
  await expect(main).toContainText(/Anmäld till huvudmannen \d+ \w+\./);
  // Steg 2: utredningen. Har ett barn blivit kränkt behövs åtgärder.
  const investigate = page.getByRole("region", { name: "Utred och bestäm åtgärder" });
  await investigate.getByLabel("Vad har hänt, och vilka har ni pratat med?").fill("Vi har pratat med barnen och personalen som var ute.");
  await investigate.getByRole("button", { name: "Spara utredningen" }).click();
  await expect(investigate.getByRole("alert")).toHaveText("Välj ja eller nej.");
  await investigate.getByRole("group", { name: "Visar utredningen att ett barn har blivit kränkt?" }).getByText("Ja", { exact: true }).click();
  await investigate.getByRole("button", { name: "Spara utredningen" }).click();
  await expect(investigate.getByRole("alert")).toHaveText("Skriv vad ni gör för att det inte ska hända igen.");
  await investigate.getByLabel("Vad gör ni för att det inte ska hända igen?").fill("En vuxen är alltid vid gungorna.");
  await investigate.getByLabel("Åtgärder till handlingsplanen (frivilligt)").fill("Fler vuxna vid gungorna\nPrata om leken på samlingen");
  await investigate.getByRole("button", { name: "Spara utredningen" }).click();
  await expect(main).toContainText("Utredningen visade att ett barn har blivit kränkt.");
  await expect(main).toContainText("Åtgärder i handlingsplanen: 2.");
  await expect(main.getByRole("link", { name: "Fler vuxna vid gungorna" })).toHaveAttribute("href", /\/plan#a-/);
  // Steg 3: uppföljningen avslutar ärendet.
  const follow = page.getByRole("region", { name: "Följ upp" });
  await follow.getByLabel("Hur har det blivit?").fill("Det har blivit lugnare vid gungorna.");
  await follow.getByRole("button", { name: "Spara och avsluta" }).click();
  await expect(main).toContainText(/Avslutat .+ av Rut Rektor\./);
  await expect(main.getByText("Avslutat", { exact: true })).toBeVisible();
  // Åtgärderna står i handlingsplanen, med varifrån de kom.
  await page.goto("/plan");
  await expect(main.getByRole("listitem").filter({ hasText: "Fler vuxna vid gungorna" })).toContainText("Från utredningen av ärende 1 om kränkande behandling.");

  // En händelse som inte är allvarlig rapporteras i appen, och tas om hand utan utredning.
  await page.goto("/abuse");
  await main.getByRole("link", { name: "Rapportera en händelse" }).click();
  await page.getByLabel("Vad har hänt?").fill("Barn C fick inte vara med i kojan.");
  await page.getByRole("button", { name: "Skicka rapporten" }).click();
  await expect(main.getByRole("status")).toContainText("Rapporten är sparad som ärende 2.");
  await page.goto("/abuse");
  const cases = page.getByRole("region", { name: "Ärenden" });
  await expect(cases.getByRole("listitem")).toHaveCount(1);
  await expect(cases.getByRole("listitem")).toContainText("Att ta hand om");
  await cases.getByRole("link", { name: "Ärende 2" }).click();
  await expect(page.getByRole("button", { name: "Det här ska utredas" })).toBeVisible();
  const handle = page.getByRole("region", { name: "Ta hand om händelsen" });
  await handle.getByLabel("Vad gjorde ni?").fill("Vi pratade om hur man är en bra kompis.");
  await handle.getByRole("button", { name: "Spara och avsluta" }).click();
  await expect(main).toContainText(/Avslutat .+ av Rut Rektor\./);
  await page.goto("/abuse");
  await expect(page.getByText("Inga öppna ärenden.").first()).toBeVisible();
  await page.getByRole("link", { name: "Visa även avslutade" }).click();
  await expect(cases.getByRole("listitem")).toHaveCount(2);
  await expect(nav(page).getByRole("link", { name: /^Kränkningar/ })).toHaveText("Kränkningar");

  // Årets plan: fem delar med förslag. Varje del markeras som klar, och sedan fastställs planen.
  await main.getByRole("link", { name: "Årets plan" }).click();
  await expect(page.getByRole("heading", { name: "Plan mot kränkande behandling", level: 1 })).toBeVisible();
  await expect(page.getByText("Inte fastställd. Klara delar: 0 av 5.")).toBeVisible();
  const parts = page.getByTestId("plan-part");
  await expect(parts).toHaveCount(5);
  await expect(parts.nth(3).getByLabel("Texten")).toHaveValue(/Är det allvarligt, har det hänt flera gånger eller är någon i personalen inblandad får rektorn veta direkt\./);
  await expect(main).toContainText("Markera alla delar som klara innan planen fastställs.");
  for (let i = 0; i < 5; i++) {
    await parts.nth(i).getByLabel("Delen är klar").check();
    await parts.nth(i).getByRole("button", { name: "Spara", exact: true }).click();
    await expect(parts.nth(i).getByText("Klar", { exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Fastställ planen" }).click();
  await expect(main).toContainText(/Fastställd .+ av Rut Rektor\. Nästa års plan ska vara klar senast /);
  await expect(page.getByRole("button", { name: "Öppna planen för nästa år" })).toBeVisible();
  await main.getByRole("link", { name: "Skriv ut" }).click();
  const print = page.getByRole("article", { name: "Plan mot kränkande behandling" });
  await expect(print.getByRole("heading", { level: 3 })).toHaveText(["Så blev förra året", "Vad har vi sett?", "Mål och åtgärder för året", "Så gör vi när något händer", "Barnen och vårdnadshavarna"]);
  await expect(print).toContainText(new RegExp(`${company}, .+\\. Fastställd \\d{4}-\\d\\d-\\d\\d av Rut Rektor\\.`));

  // Guiden, kravlistan och Året ser planen.
  await page.goto("/guide/barnens-trygghet");
  await expect(page.getByText("Appen ser att årets plan är fastställd.")).toBeVisible();
  await page.goto("/compliance");
  await page.getByRole("region", { name: "Kravlistor" }).getByRole("listitem").filter({ hasText: "Inför tillsyn" }).getByRole("link", { name: "Öppna listan" }).click();
  await expect(page.locator("#forskola-plan")).toContainText("Kränkningar: Planen mot kränkande behandling är fastställd");
  await expect(page.locator("#forskola-krankning")).toContainText("Kränkningar: Ärenden om kränkande behandling det senaste året: 2. Öppna: 0. Inget är försenat.");
  await page.goto("/year");
  await expect(main).toContainText("Nästa års plan mot kränkande behandling");

  // Ändringsloggen säger vad som gjordes, men aldrig vad som stod i ärendena.
  await page.goto("/log");
  for (const text of ["Rapporterade kränkande behandling, ärende 1", "Anmälde ärende 1 om kränkande behandling till huvudmannen", "Utredde ärende 1 om kränkande behandling", "Avslutade ärende 1 om kränkande behandling", "Fastställde planen mot kränkande behandling"]) {
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
  }
  await expect(main).not.toContainText("knuffat");
  await expect(main).not.toContainText("kojan");

  // En avstängd modul syns inte, och dess sidor finns inte, inte heller bakom QR-koden.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Kränkande behandling" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Kränkande behandling" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Kränkningar", exact: true })).toHaveCount(0);
  for (const path of ["/abuse", "/abuse/new", "/abuse/plan", "/abuse/plan/print", new URL(caseUrl).pathname]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  }
  expect((await phone.goto(`/t/${code}`))?.status()).toBe(404);
  expect((await phone.request.post("/api/abuse", { multipart: { code, text: "Barn A blev retad.", name: "Kim Kollega", clientId: "aaaaaaaa-0000-4000-8000-000000000000" } })).status()).toBe(404);
  // Platsens kod har kvar de andra valen (avvikelsen och utflykten), men inte kränkningen.
  await phone.goto(address);
  await expect(phone.getByRole("link", { name: "Rapportera en avvikelse" })).toBeVisible();
  await expect(phone.getByRole("link", { name: "Ett barn har blivit kränkt" })).toHaveCount(0);
  // Slås modulen på igen ligger ärendena kvar.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Kränkande behandling" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Kränkande behandling" })).toBeVisible();
  await page.goto("/abuse?all=1");
  await expect(cases.getByRole("listitem")).toHaveCount(2);
  await phone.context().close();
});
