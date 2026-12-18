import { expect, test, type Page } from "@playwright/test";
import { newCompany, OWNER_KEY, unique, openCustomer } from "./helpers";

// Kundens läge (docs/kunder.md): ägaren pausar, varnar och avslutar en kund från ägarsidan. En pausad kund
// kan läsa och hämta ut sina uppgifter, och QR-sidorna fungerar. I ett avslutat företag kommer ingen in.

// Dagen i svensk tid, som appen räknar.
const iso = (days: number) => new Date(Date.now() + days * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });

/** Ägaren byter läge på företaget, i en egen webbläsare. */
async function setStatus(owner: Page, company: string, status: string, opts: { until?: string; note?: string } = {}) {
  // Läget ändras på kundens egen sida. Listan visar sedan läget och anteckningen.
  await openCustomer(owner, company);
  const form = owner.getByRole("region", { name: "Ändra läge" });
  await form.getByLabel("Läge").selectOption({ label: status });
  if (opts.until !== undefined) await form.getByLabel("Till och med (frivilligt)").fill(opts.until);
  await form.getByLabel("Din egen anteckning (visas aldrig för kunden)").fill(opts.note ?? "");
  await form.getByRole("button", { name: "Spara läget" }).click();
  await expect(form.getByRole("status")).toHaveText("Sparat.");
  await owner.getByRole("link", { name: "Till kunderna" }).click();
  const row = owner.getByRole("region", { name: "Företag" }).getByRole("listitem").filter({ hasText: company });
  await expect(row).toBeVisible();
  return row;
}

test("kundens läge: pausa, varna, prov som går ut, avsluta och slå på igen", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const company = unique(page, "Kundföretaget");
  const email = await newCompany(page, { company, admin: "Rut Rektor", pack: "Förskola" });
  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();

  // En plats med QR-kod, medan allt fungerar.
  await page.goto("/settings/places");
  await page.getByLabel("Platsens namn").fill("Gården");
  await page.getByRole("button", { name: "Lägg till platsen" }).click();
  const row = page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("textbox", { name: "Byt namn: Gården" }) });
  await row.getByRole("link", { name: "Skylt att skriva ut" }).click();
  const address = new URL((await page.getByRole("img", { name: /\/p\// }).getAttribute("aria-label"))!).pathname;

  // Pausad: en rad överst, allt går att läsa, inget att ändra med, och uppgifterna går att hämta ut.
  const paused = await setStatus(owner, company, "Pausad", { note: "Faktura 1042 förfallen" });
  await expect(paused).toContainText("Pausad");
  await expect(paused).toContainText("Faktura 1042 förfallen");
  await page.goto("/plan");
  const banner = page.getByRole("status").filter({ hasText: "Företagets konto är pausat." });
  await expect(banner).toContainText("Ni kan läsa allt, men inte lägga till eller ändra.");
  await expect(page.getByRole("heading", { name: "Handlingsplan", level: 1 })).toBeVisible();
  await expect(page.locator("#new-title")).toHaveCount(0);
  await page.goto("/settings/places");
  await expect(page).toHaveURL(/\/overview$/);
  await banner.getByRole("link", { name: "Hämta ut era uppgifter" }).click();
  await expect(page.getByRole("heading", { name: "Hämta ut allt", level: 1 })).toBeVisible();
  // Också pausad får den ansvariga ut allt som en zip-fil.
  const zip = await page.request.get("/settings/export/download");
  expect(zip.status()).toBe(200);
  expect(zip.headers()["content-type"]).toBe("application/zip");
  // Ändringsloggen säger vad som hände, men ägarens anteckning står inte där.
  await page.goto("/log");
  await expect(page.getByText("Företagets konto pausades", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Faktura 1042")).toHaveCount(0);
  // QR-sidan fungerar: en olycka ska gå att rapportera fast fakturan är obetald.
  const phoneContext = await browser.newContext();
  const phone = await phoneContext.newPage();
  expect((await phone.goto(address))?.status()).toBe(200);
  await expect(phone.getByRole("link", { name: "Rapportera en avvikelse" })).toBeVisible();

  // Aktiv med ett datum: den ansvariga får en varning, och allt fungerar.
  const warned = await setStatus(owner, company, "Aktiv", { until: iso(5) });
  await expect(warned).toContainText(`Aktiv, pausas efter ${iso(5)}`);
  await page.goto("/plan");
  await expect(page.getByRole("status").filter({ hasText: `Företagets konto pausas efter ${iso(5)} om inget ändras.` })).toBeVisible();
  await expect(banner).toHaveCount(0);
  await expect(page.locator("#new-title")).toHaveCount(1);

  // Prov som har gått ut: företaget är pausat av sig självt.
  const expired = await setStatus(owner, company, "Prov", { until: iso(-3) });
  await expect(expired).toContainText(`Pausad, Pausad sedan ${iso(-3)}`);
  await page.goto("/plan");
  await expect(banner).toBeVisible();
  // Prov som gäller: en rad om hur länge.
  await setStatus(owner, company, "Prov", { until: iso(14) });
  await page.goto("/plan");
  await expect(page.getByRole("status").filter({ hasText: `Ni provar tjänsten till och med ${iso(14)}.` })).toBeVisible();
  await expect(page.locator("#new-title")).toHaveCount(1);

  // Avslutad: den som är inne åker ut, ingen kommer in, och QR-sidan finns inte.
  await setStatus(owner, company, "Avslutad");
  await page.goto("/plan");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("E-post").fill(email);
  await page.getByLabel("Lösenord").fill("testets-losenord-1");
  await page.getByRole("button", { name: "Logga in" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Företagets konto är avslutat. Hör av dig till den ni köper tjänsten av.");
  expect((await phone.goto(address))?.status()).toBe(404);
  await phoneContext.close();

  // Aktiv igen: inloggningen fungerar, utan rader överst.
  const active = await setStatus(owner, company, "Aktiv", { until: "" });
  await expect(active).toContainText("Aktiv");
  await page.getByRole("button", { name: "Logga in" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByRole("status").filter({ hasText: /pausat|pausas|provar/ })).toHaveCount(0);
  await ownerContext.close();
});
