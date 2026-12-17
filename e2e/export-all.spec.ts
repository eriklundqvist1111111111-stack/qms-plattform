import { unzipSync } from "fflate";
import { expect, test } from "@playwright/test";
import { newCompany, OWNER_KEY, unique } from "./helpers";

// Hämta ut allt (docs/kunder.md): den ansvariga får en zip-fil med allt företaget har i appen, och ägaren kan
// hämta samma fil från ägarsidan. Ingen annan kommer åt den.

test("hämta ut allt: den ansvariga och ägaren får zip-filen, ingen annan", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const company = unique(page, "Exportföretaget");
  const email = await newCompany(page, { company, admin: "Rut Rektor", pack: "Förskola" });

  // Något att hitta i filen, och en kollega som inte är ansvarig.
  await page.goto("/plan");
  await page.getByText("+ Lägg till en åtgärd").click();
  await page.locator("#new-title").fill("Byt batteri i brandvarnaren");
  await page.getByRole("button", { name: "Lägg till", exact: true }).click();
  await expect(page.getByRole("main")).toContainText("Byt batteri i brandvarnaren");
  await page.goto("/settings");
  await page.getByText("+ Bjud in en användare").click();
  await page.getByLabel("Namn", { exact: true }).fill("Kim Kollega");
  await page.getByLabel("E-post", { exact: true }).fill(`kim-${email}`);
  await page.getByLabel("Roll", { exact: true }).selectOption("STAFF");
  await page.getByRole("button", { name: "Skapa inbjudan" }).click();
  const invite = await page.getByLabel("Länk till inbjudan").inputValue();

  // Sidan förklarar vad som är med, och filen går att packa upp.
  await page.goto("/settings");
  await page.getByRole("region", { name: "Hämta ut allt" }).getByRole("link", { name: "Öppna Hämta ut allt" }).click();
  await expect(page.getByRole("heading", { name: "Hämta ut allt", level: 1 })).toBeVisible();
  const main = page.getByRole("main");
  await expect(main).toContainText("Lösenord, nycklar och koder.");
  await expect(main).toContainText("Enheten som är med:");
  const href = (await main.getByRole("link", { name: "Hämta zip-filen" }).getAttribute("href"))!;
  const got = await page.request.get(href);
  expect(got.status()).toBe(200);
  expect(got.headers()["content-type"]).toBe("application/zip");
  expect(got.headers()["content-disposition"]).toContain("attachment");
  const out = unzipSync(new Uint8Array(await got.body()));
  const paths = Object.keys(out);
  const text = (p: string) => new TextDecoder().decode(out[paths.find((x) => x.endsWith(p))!]);
  expect(text("LÄS MIG.txt")).toContain(`Allt som ${company} har i appen`);
  expect(text("/Data/Action.json")).toContain("Byt batteri i brandvarnaren");
  expect(text("/Data/User.json")).toContain("Kim Kollega");
  expect(paths.some((p) => p.includes("/Excel/") && p.endsWith(".xlsx"))).toBe(true);
  expect(paths.some((p) => p.includes("/Ändringslogg/") && p.endsWith(".xlsx"))).toBe(true);
  expect(text("Företaget.json")).toContain(email);
  for (const p of paths.filter((x) => x.endsWith(".json") && !x.includes("andringslogg"))) expect(new TextDecoder().decode(out[p]), p).not.toMatch(/"(passwordHash|tokenHash|secret)"/);
  // Det står i ändringsloggen vem som hämtade.
  await page.goto("/log");
  await expect(page.getByText(/^Hämtade ut alla uppgifter för /).first()).toBeVisible();

  // Kollegan är inte ansvarig: ingen sida och ingen fil.
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto(new URL(invite).pathname);
  await p2.getByLabel("Lösenord (minst 12 tecken)").fill("kollegans-losenord-3");
  await p2.getByLabel("Samma lösenord igen").fill("kollegans-losenord-3");
  await p2.getByRole("button", { name: "Spara och logga in" }).click();
  await expect(p2).toHaveURL(/\/overview$/);
  await p2.goto("/settings");
  await expect(p2.getByRole("region", { name: "Hämta ut allt" })).toHaveCount(0);
  await p2.goto("/settings/export");
  await expect(p2).toHaveURL(/\/overview$/);
  expect((await p2.request.get("/settings/export/download")).headers()["content-type"]).not.toBe("application/zip");
  await other.close();

  // Ägaren hämtar samma fil från ägarsidan. Utan ägarsidans nyckel finns adressen inte.
  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  await owner.goto("/owner");
  await owner.getByLabel("Nyckel").fill(OWNER_KEY);
  await owner.getByRole("button", { name: "Öppna", exact: true }).click();
  const row = owner.getByRole("region", { name: "Företag" }).getByRole("listitem").filter({ hasText: company });
  const ownerHref = (await row.getByRole("link", { name: "Hämta ut allt" }).getAttribute("href"))!;
  const ownerZip = await owner.request.get(ownerHref);
  expect(ownerZip.headers()["content-type"]).toBe("application/zip");
  expect(Object.keys(unzipSync(new Uint8Array(await ownerZip.body()))).some((p) => p.endsWith("LÄS MIG.txt"))).toBe(true);
  expect((await page.request.get(ownerHref)).status()).toBe(404);
  expect((await owner.request.get("/owner/export?company=finns-inte")).status()).toBe(404);
  await ownerContext.close();
  await page.goto("/log");
  await expect(page.getByText("Ägaren av tjänsten").first()).toBeVisible();
});
