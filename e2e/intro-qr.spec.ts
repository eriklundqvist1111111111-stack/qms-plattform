import { expect, test, type Browser, type Page } from "@playwright/test";
import { nav, newCompany, unique } from "./helpers";

// Listan för vikarier och nya (docs/kompetens.md): introduktionen via platsens QR-kod, utan inloggning.
// Den är avstängd från början. Testet lägger upp en egen förskola.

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

test("en vikarie går igenom introduktionen via platsens QR-kod, och förskolan ser vem och när", async ({ page, browser }) => {
  const company = unique(page, "Förskolan Ny");
  await newCompany(page, { company, admin: "Rut Rektor", pack: "Förskola" });
  const main = page.getByRole("main");
  await page.goto("/settings/places");
  await page.getByLabel("Platsens namn").fill("Hallen");
  await page.getByRole("button", { name: "Lägg till platsen" }).click();
  await expect(main.getByRole("textbox", { name: "Byt namn: Hallen" })).toBeVisible();
  const address = await qrAddress(page, "Hallen");
  const code = address.split("/").pop()!;

  // Avstängd från början: valet finns inte på platsens QR-kod, och sidan finns inte.
  await nav(page).getByRole("link", { name: "Kompetens", exact: true }).click();
  const qr = page.getByRole("region", { name: "Introduktion via QR-kod" });
  await expect(qr).toContainText("Avstängd");
  const phone = await visitor(browser);
  await phone.goto(address);
  await expect(phone.getByRole("link", { name: "Rapportera en avvikelse" })).toBeVisible();
  await expect(phone.getByRole("link", { name: "Jag är ny här" })).toHaveCount(0);
  expect((await phone.goto(`/i/${code}`))?.status()).toBe(404);
  await page.goto("/guide/barnens-trygghet");
  await expect(page.getByText("Appen ser att vikarier kan gå igenom introduktionen via QR-koden.")).toHaveCount(0);
  // Den som svarar Nej på guidens fråga om vikarier får en länk hit.
  await page.getByRole("group", { name: "Får vikarier en introduktion första dagen?" }).getByRole("button", { name: "Nej" }).click();
  await page.getByRole("link", { name: "Slå på introduktionen via QR-kod under Kompetens" }).click();
  await expect(page).toHaveURL(/\/competence#intro-qr$/);

  // Den ansvariga slår på den.
  await qr.getByRole("button", { name: "Slå på introduktionen via QR-kod" }).click();
  await expect(qr).toContainText("Påslagen");
  await expect(qr).toContainText("Ingen har gått igenom listan via QR-koden än.");

  // Vikarien skannar koden, bockar av allt och skriver sitt namn.
  await phone.goto(address);
  await phone.getByRole("link", { name: "Jag är ny här" }).click();
  await expect(phone).toHaveURL(new RegExp(`/i/${code}$`));
  const form = phone.getByRole("main");
  await expect(phone.getByRole("heading", { name: "Jag är ny här", level: 1 })).toBeVisible();
  await expect(form).toContainText("Vet hur barnen räknas in: ute, på utflykt och vid utrymning");
  const send = phone.getByRole("button", { name: "Jag har gått igenom allt" });
  await send.click();
  await expect(form.getByRole("alert")).toHaveText("Bocka av alla punkter. Fråga personalen om något är oklart.");
  await expect(form).toContainText("0 av 14 bockade.");
  for (const box of await form.getByRole("checkbox").all()) await box.check();
  await expect(form).toContainText("14 av 14 bockade.");
  await send.click();
  await expect(form.getByRole("alert")).toHaveText("Skriv ditt namn, minst två tecken.");
  await phone.getByLabel("Ditt namn").fill("Kim Vikarie");
  await send.click();
  await expect(form.getByRole("status")).toContainText("Tack, Kim Vikarie! Det är sparat.");

  // Förskolan ser vem som har gått igenom listan, och guiden och ändringsloggen ser det.
  await page.goto("/competence");
  const runs = qr.getByRole("listitem");
  await expect(runs).toHaveCount(1);
  await expect(runs).toContainText("Kim Vikarie");
  await expect(runs).toContainText("14 punkter. Hallen.");
  await page.goto("/guide/barnens-trygghet");
  await expect(page.getByText("Appen ser att vikarier kan gå igenom introduktionen via QR-koden.")).toBeVisible();
  await page.goto("/log");
  for (const text of ["Slog på introduktionen via QR-kod", "Kim Vikarie gick igenom introduktionen via QR-koden"]) {
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
  }

  // En rad som lagts in på skoj går att ta bort, och när den ansvariga stänger av finns sidan inte längre.
  await page.goto("/competence");
  page.once("dialog", (d) => d.accept());
  await qr.getByRole("button", { name: "Ta bort Kim Vikarie" }).click();
  await expect(qr).toContainText("Ingen har gått igenom listan via QR-koden än.");
  await qr.getByRole("button", { name: "Stäng av" }).click();
  await expect(qr).toContainText("Avstängd");
  expect((await phone.goto(`/i/${code}`))?.status()).toBe(404);
  expect((await phone.request.post("/api/intro", { multipart: { code, name: "Kim Vikarie" } })).status()).toBe(400);
  await phone.goto(address);
  await expect(phone.getByRole("link", { name: "Jag är ny här" })).toHaveCount(0);
  await phone.context().close();
});
