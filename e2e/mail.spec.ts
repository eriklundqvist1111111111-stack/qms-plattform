import { expect, test, type Page } from "@playwright/test";
import { openDemo } from "./helpers";

const CRON_SECRET = "e2e-morgonkorning-0123456789";

/** Adressen i platsens QR-kod, läst från skylten. */
async function qrCode(page: Page, place: string): Promise<string> {
  await page.goto("/settings/places");
  const row = page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("textbox", { name: `Byt namn: ${place}` }) });
  await row.getByRole("link", { name: "Skylt att skriva ut" }).click();
  return new URL((await page.getByRole("img", { name: /\/p\// }).getAttribute("aria-label"))!).pathname.split("/").pop()!;
}

test("var och en väljer själv vad den vill ha via e-post", async ({ page }) => {
  await openDemo(page);
  await page.goto("/settings");
  const notify = page.getByRole("region", { name: "Påminnelser via e-post" });
  const weekly = notify.getByLabel("Veckans sammanfattning på måndag morgon");
  await expect(notify.getByLabel(/Påminn mig tre dagar innan/)).toBeChecked();
  await expect(weekly).toBeChecked();
  await expect(notify.getByLabel("Mejla mig när något nytt kommer in via en QR-kod")).toBeChecked();
  await weekly.uncheck();
  await notify.getByRole("button", { name: "Spara mina val" }).click();
  await expect(notify.getByRole("status")).toHaveText("Sparat.");
  try {
    await page.reload();
    await expect(weekly).not.toBeChecked();
    await expect(notify.getByLabel(/Påminn mig tre dagar innan/)).toBeChecked();
    // Valet står i ändringsloggen.
    await page.goto("/log");
    await expect(page.getByRole("main").getByRole("listitem").first()).toContainText("Veckans sammanfattning");
  } finally {
    await page.goto("/settings");
    await weekly.check();
    await notify.getByRole("button", { name: "Spara mina val" }).click();
    await expect(notify.getByRole("status")).toHaveText("Sparat.");
  }

  // Läsaren väljer också själv, men mejlet om det som kommer in via QR går bara till ansvariga och skyddsombud.
  await openDemo(page, "reader");
  await page.goto("/settings");
  await expect(notify.getByLabel("Veckans sammanfattning på måndag morgon")).toBeChecked();
  await expect(notify.getByLabel("Mejla mig när något nytt kommer in via en QR-kod")).toHaveCount(0);
  await expect(notify.getByText("Senaste mejlen")).toHaveCount(0);
  await notify.getByRole("button", { name: "Spara mina val" }).click();
  await expect(notify.getByRole("status")).toHaveText("Sparat.");
  await openDemo(page, "safety");
  await page.goto("/settings");
  await expect(notify.getByLabel("Mejla mig när något nytt kommer in via en QR-kod")).toBeChecked();
});

test("en rapport via QR-koden ger ett mejl utan rapportens text, och demon skickar aldrig", async ({ page }) => {
  await openDemo(page);
  const code = await qrCode(page, "Kontoret");
  const secret = `Hemlig text ${Date.now() % 100_000}`;
  const sent = await page.request.post("/api/report", { multipart: { code, text: secret, reporterName: "Kim" } });
  expect(sent.status()).toBe(200);
  const { number } = (await sent.json()) as { number: number };
  try {
    // Mejlet skickas efter svaret: den ansvariga ser det i listan över de senaste mejlen.
    const notify = page.getByRole("region", { name: "Påminnelser via e-post" });
    await expect(async () => {
      await page.goto("/settings");
      await expect(notify.getByRole("listitem").filter({ hasText: `Lindqvist Mekaniska: Ny avvikelse, ärende ${number}` }).first()).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await expect(notify).toContainText("Demon skickar aldrig e-post. Det som skulle ha skickats står här.");
    const rows = notify.getByRole("listitem").filter({ hasText: `ärende ${number}` });
    // Till den ansvariga och skyddsombudet, inte till personalen eller läsaren.
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText("Inte skickat");
    await expect(notify).not.toContainText(secret);
  } finally {
    await page.goto("/reports?status=new");
    await page.getByRole("main").locator("tbody tr").filter({ hasText: secret }).getByRole("link").click();
    await page.getByText("Ta bort ärendet").first().click();
    await page.getByLabel("Ja, ta bort ärendet").check();
    await page.getByRole("button", { name: "Ta bort ärendet" }).click();
    await expect(page).toHaveURL(/\/reports$/);
  }
});

test("morgonkörningen går bara att starta med rätt nyckel", async ({ request }) => {
  expect((await request.get("/api/cron/daily")).status()).toBe(401);
  expect((await request.get("/api/cron/daily", { headers: { authorization: "Bearer fel-nyckel-som-inte-finns" } })).status()).toBe(401);
  expect((await request.post("/api/cron/daily", { headers: { authorization: `Bearer ${CRON_SECRET}` } })).status()).toBe(405);
  const run = await request.get("/api/cron/daily", { headers: { authorization: `Bearer ${CRON_SECRET}` } });
  expect(run.status()).toBe(200);
  // Demon hoppas över. Ingen e-posttjänst är kopplad i testerna, så inget skickas och inget misslyckas:
  // det som skulle ha skickats (t.ex. veckans sammanfattning om det är måndag) räknas som inte skickat.
  const result = (await run.json()) as { units: number; sent: number; skipped: number; failed: number };
  expect(result.units).toBeGreaterThanOrEqual(1);
  expect(result).toMatchObject({ sent: 0, failed: 0 });
  // En körning till samma dag ger inga nya mejl.
  const again = (await (await request.get("/api/cron/daily", { headers: { authorization: `Bearer ${CRON_SECRET}` } })).json()) as { sent: number; failed: number };
  expect(again).toMatchObject({ sent: 0, failed: 0 });
});
