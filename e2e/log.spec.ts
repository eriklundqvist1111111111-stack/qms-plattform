import { expect, test } from "@playwright/test";
import { openDemo } from "./helpers";

/**
 * Raden med texten, var den än står i loggen: går bakåt sida för sida tills den hittas. Varje sida öppnas
 * med sin adress, så att nästa sida säkert är laddad innan den läses (loggen har många sidor i demon).
 */
async function entry(page: import("@playwright/test").Page, text: string) {
  for (let i = 1; i <= 30; i++) {
    await page.goto(i === 1 ? "/log" : `/log?page=${i}`);
    await expect(page.getByRole("heading", { name: "Ändringslogg", level: 1 })).toBeVisible();
    const row = page.getByRole("main").getByRole("listitem").filter({ hasText: text });
    if (await row.count()) return row.first();
    if (!(await page.getByRole("link", { name: /^Äldre/ }).count())) break;
  }
  throw new Error(`Hittar inte raden i loggen: ${text}`);
}

test("ändringsloggen visar vem som gjorde vad och går att kontrollera", async ({ page }) => {
  await openDemo(page);
  await page.goto("/log");
  await expect(page.getByRole("heading", { name: "Ändringslogg", level: 1 })).toBeVisible();
  await expect(await entry(page, "Skapade företaget Lindqvist Mekaniska")).toContainText("Hela företaget");
  await expect(await entry(page, "Lade till Rut Sand (Läsare)")).toContainText("Demo");
  const action = await entry(page, 'Lade till åtgärden "Byt ut den trasiga stegen i lagret"');
  await expect(action).toContainText("Ansvarig");
  await expect(action).toContainText("Johan Berg");
  await expect(action).toContainText("Den är avspärrad men står kvar.");
  // Modulernas tabeller står med egna meningar och namn i stället för id.
  const doc = await entry(page, "Lade in dokumentet RUT-012 Kalibrering av mätverktyg");
  await expect(doc).toContainText("Ägare");
  await expect(doc).toContainText("Anna Ek");
  await expect(await entry(page, "Lade till dokumenttypen Rutin")).toContainText("Demo");
  await page.goto("/log");
  // Lösenord och nycklar står aldrig i loggen.
  await expect(page.getByRole("main")).not.toContainText("passwordHash");
  await expect(page.getByRole("main")).not.toContainText("argon2");

  await page.getByRole("button", { name: "Kontrollera loggen" }).click();
  const result = page.getByRole("status");
  await expect(result).toContainText(/Loggen är hel: \d+ rader kontrollerade\./);
  await expect(result).toContainText(/[0-9a-f]{64}/);
});
