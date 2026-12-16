import { expect, test, type Browser, type Page } from "@playwright/test";
import { nav, newCompany, unique } from "./helpers";

// Utflykter (docs/utflykter.md): utflyktsmålen med sina risker, kontrollen före avfärd med förskolans egna
// punkter, och räkningen av barnen vid hemkomst, i appen och via platsens QR-kod utan inloggning.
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

test("utflykter: ett utflyktsmål med risker, kontrollen före avfärd via QR-koden, och räkningen av barnen vid hemkomst", async ({ page, browser }) => {
  const company = unique(page, "Förskolan Skogen");
  await newCompany(page, { company, admin: "Rut Rektor", pack: "Förskola" });
  const main = page.getByRole("main");
  await nav(page).getByRole("link", { name: "Utflykter", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Utflykter", level: 1 })).toBeVisible();
  await expect(page.getByText("Ingen utflykt pågår. Utflyktsmål: 0.")).toBeVisible();
  const how = page.getByRole("region", { name: "Så gör ni" });
  await expect(how.getByRole("listitem")).toHaveCount(4);
  await expect(how).toContainText("Bara antal barn sparas, aldrig namn.");

  // Ett utflyktsmål: har det risker ska det stå hur ni gör, och barns namn byts mot barn A.
  await page.getByRole("link", { name: "Lägg till ett utflyktsmål" }).click();
  await expect(page.getByRole("heading", { name: "Nytt utflyktsmål", level: 1 })).toBeVisible();
  const saveSite = page.getByRole("button", { name: "Spara målet" });
  await saveSite.click();
  await expect(main.getByRole("alert")).toHaveText("Skriv vad målet heter.");
  await page.getByLabel("Vad heter målet?").fill("Sjön");
  await page.getByLabel("Vatten nära (sjö, bäck, damm)").check();
  await expect(main).toContainText("Förslag: En vuxen står alltid mellan barnen och vattnet.");
  await saveSite.click();
  await expect(main.getByRole("alert")).toHaveText("Skriv hur ni gör med riskerna på platsen.");
  await page.getByLabel("Så gör vi här").fill("Kalle får inte gå ut på bryggan utan en vuxen.");
  await main.getByRole("button", { name: "Byt till barn A" }).click();
  await expect(page.getByLabel("Så gör vi här")).toHaveValue("Barn A får inte gå ut på bryggan utan en vuxen.");
  await saveSite.click();
  await expect(page.getByRole("heading", { name: "Utflykter", level: 1 })).toBeVisible();
  const sites = page.getByRole("region", { name: "Utflyktsmål" });
  await expect(sites.getByRole("listitem")).toHaveText(/Sjön\s*Risker: 1\./);

  // Förskolans egna punkter läggs sist i kontrollen före avfärd.
  const checks = page.getByRole("region", { name: "Kontrollen före avfärd" });
  await expect(checks.getByRole("listitem")).toHaveCount(8);
  await checks.getByText("Egna punkter", { exact: true }).click();
  await page.locator("#own-checks").fill("Västarna är med");
  await checks.getByRole("button", { name: "Spara punkterna" }).click();
  await expect(checks.getByRole("status")).toHaveText("Sparat.");
  await expect(checks.getByRole("listitem")).toHaveCount(9);
  await expect(checks.getByRole("listitem").last()).toHaveText("Västarna är med");

  // Guiden och kravlistan inför tillsyn ser utflyktsmålet.
  await page.goto("/guide/barnens-trygghet");
  await expect(page.getByText("Appen ser att ni har lagt in utflyktsmål.")).toBeVisible();
  await page.goto("/compliance");
  await page.getByRole("region", { name: "Kravlistor" }).getByRole("listitem").filter({ hasText: "Inför tillsyn" }).getByRole("link", { name: "Öppna listan" }).click();
  await expect(page.locator("#forskola-utflykt")).toContainText("Skollagen 8 kap. 2 §");
  await expect(page.locator("#forskola-utflykt")).toContainText("Utflykter: Utflyktsmål med risker genomgångna: 1. Utflykter det senaste året: 0, alla med kontroll före avfärd.");

  // Via platsens QR-kod, utan inloggning: kontrollen före avfärd.
  await page.goto("/settings/places");
  await page.getByLabel("Platsens namn").fill("Hallen");
  await page.getByRole("button", { name: "Lägg till platsen" }).click();
  await expect(main.getByRole("textbox", { name: "Byt namn: Hallen" })).toBeVisible();
  const address = await qrAddress(page, "Hallen");
  const code = address.split("/").pop()!;
  const phone = await visitor(browser);
  await phone.goto(address);
  await phone.getByRole("link", { name: "Vi går på utflykt" }).click();
  await expect(phone).toHaveURL(new RegExp(`/x/${code}$`));
  const form = phone.getByRole("main");
  await expect(phone.getByRole("heading", { name: "Vi går på utflykt", level: 1 })).toBeVisible();
  const go = phone.getByRole("button", { name: "Vi går", exact: true });
  await go.click();
  await expect(form.getByRole("alert")).toHaveText("Välj vart ni ska.");
  await phone.getByLabel("Vart ska ni?").selectOption({ label: "Sjön" });
  // Riskerna på målet och hur förskolan gör visas innan gruppen går.
  await expect(form.getByRole("note")).toContainText("Vatten nära (sjö, bäck, damm).");
  await expect(form.getByRole("note")).toContainText("Barn A får inte gå ut på bryggan utan en vuxen.");
  await go.click();
  await expect(form.getByRole("alert")).toHaveText("Skriv hur många barn som följer med.");
  await phone.getByLabel("Antal barn").fill("12");
  await phone.getByLabel("Antal vuxna").fill("3");
  await expect(form).toContainText("4 barn per vuxen.");
  await go.click();
  await expect(form.getByRole("alert")).toHaveText("Bocka av allt i listan innan ni går.");
  await expect(form).toContainText("0 av 9 bockade.");
  for (const box of await form.getByRole("checkbox").all()) await box.check();
  await expect(form).toContainText("9 av 9 bockade.");
  await go.click();
  await expect(form.getByRole("alert")).toHaveText("Skriv ditt namn.");
  await phone.getByLabel("Ditt namn").fill("Kim Kollega");
  await go.click();
  await expect(form.getByRole("status")).toContainText("Utflykt pågår: Sjön");
  await expect(form.getByRole("status")).toContainText("12 barn och 3 vuxna.");
  // Samma mobil minns utflykten: sidan öppnas igen vid hemkomst.
  await phone.reload();
  await expect(form.getByRole("status")).toContainText("Utflykt pågår: Sjön");
  // En annan mobil ser ingenting om att en utflykt pågår.
  const other = await visitor(browser);
  await other.goto(`/x/${code}`);
  await expect(other.getByRole("button", { name: "Vi går", exact: true })).toBeVisible();
  await expect(other.getByRole("main")).not.toContainText("Utflykt pågår");
  await other.context().close();

  // De som är inloggade ser att utflykten pågår: på översikten, i menyn och i listan.
  await page.goto("/overview");
  await expect(page.getByRole("region", { name: "Gör det här först" })).toContainText("Utflykt pågår: Sjön");
  await expect(nav(page).getByRole("link", { name: /^Utflykter/ })).toContainText("1 pågår");
  await page.goto("/excursions");
  await expect(page.getByText("Utflykter som pågår: 1. Utflyktsmål: 1.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Pågår nu" }).getByRole("listitem")).toContainText("12 barn och 3 vuxna.");

  // Vid hemkomst: elva av tolv måste förklaras, och sidan påminner om rutinen för försvunnet barn.
  const back = phone.getByRole("button", { name: "Vi är tillbaka" });
  await back.click();
  await expect(form.getByRole("alert")).toHaveText("Skriv hur många barn ni räknade.");
  await phone.getByLabel("Hur många barn räknade ni?").fill("11");
  await back.click();
  await expect(form.getByRole("alert")).toContainText("Ni gick med 12 barn men räknade 11. Räkna igen.");
  await expect(form.getByRole("alert")).toContainText("följ rutinen för försvunnet barn och ring 112");
  await phone.getByLabel("Stämmer inte antalet: vad hände?").fill("Alva blev hämtad vid parken.");
  await form.getByRole("button", { name: "Byt till barn A" }).click();
  await expect(phone.getByLabel("Stämmer inte antalet: vad hände?")).toHaveValue("Barn A blev hämtad vid parken.");
  await back.click();
  await expect(form.getByRole("status")).toHaveText("Tack! Det är sparat, med er förklaring.");
  await phone.reload();
  await expect(go).toBeVisible();

  // Utflykten står bland de senaste, med förklaringen och vad som bockades av.
  await page.goto("/excursions");
  await expect(page.getByText("Ingen utflykt pågår. Utflyktsmål: 1.")).toBeVisible();
  const recent = page.getByRole("region", { name: "Senaste utflykterna" });
  await expect(recent.getByRole("listitem")).toContainText("11 av 12 inräknade");
  await recent.getByRole("link", { name: "Sjön" }).click();
  await expect(page.getByRole("heading", { name: "Utflykt: Sjön", level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Tillbaka" })).toContainText("Barn A blev hämtad vid parken.");
  await expect(page.getByRole("region", { name: "Tillbaka" })).toContainText("Inräknade av Kim Kollega.");
  const ticked = page.getByRole("region", { name: "Bockat före avfärd" });
  await expect(ticked.getByRole("listitem")).toHaveCount(9);
  await expect(ticked).toContainText("Kontrollen gjordes av Kim Kollega.");

  // I appen: ett mål som inte är sparat, och alla barn inräknade.
  await page.goto("/excursions");
  await page.getByRole("link", { name: "Ny utflykt" }).click();
  await expect(page.getByRole("heading", { name: "Före avfärd", level: 1 })).toBeVisible();
  await page.getByLabel("Vart ska ni?").selectOption({ label: "Ett annat mål" });
  await page.getByLabel("Vad heter målet?").fill("Biblioteket");
  await page.getByLabel("Antal barn").fill("9");
  await page.getByLabel("Antal vuxna").fill("2");
  await expect(main).toContainText("4,5 barn per vuxen.");
  for (const box of await main.getByRole("checkbox").all()) await box.check();
  await page.getByRole("button", { name: "Vi går", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Utflykt: Biblioteket", level: 1 })).toBeVisible();
  const excursionUrl = page.url();
  await page.getByLabel("Hur många barn räknade ni?").fill("9");
  await page.getByRole("button", { name: "Vi är tillbaka" }).click();
  await expect(page.getByRole("region", { name: "Tillbaka" })).toContainText("Alla inräknade");
  await expect(page.getByRole("region", { name: "Tillbaka" })).toContainText("9 av 9 barn räknades in. Inräknade av Rut Rektor.");

  // Ändringsloggen säger vad som hände.
  await page.goto("/log");
  for (const text of ["Lade till utflyktsmålet Sjön", "Gick på utflykt till Sjön med 12 barn", "Räknade in barnen efter utflykten till Sjön: 11 av 12", "Gick på utflykt till Biblioteket med 9 barn"]) {
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
  }

  // En avstängd modul syns inte, och dess sidor finns inte, inte heller bakom QR-koden.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Utflykter" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Utflykter" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Utflykter", exact: true })).toHaveCount(0);
  for (const path of ["/excursions", "/excursions/new", "/excursions/sites/new", new URL(excursionUrl).pathname]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  }
  expect((await phone.goto(`/x/${code}`))?.status()).toBe(404);
  expect((await phone.request.post("/api/excursions", { multipart: { op: "start", code, key: "aaaaaaaa-0000-4000-8000-000000000000", name: "Kim Kollega", siteName: "Parken", children: "5", adults: "2" } })).status()).toBe(404);
  // Slås modulen på igen ligger utflykterna kvar.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Utflykter" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Utflykter" })).toBeVisible();
  await page.goto("/excursions");
  await expect(page.getByRole("region", { name: "Senaste utflykterna" }).getByRole("listitem")).toHaveCount(2);
  await phone.context().close();
});
