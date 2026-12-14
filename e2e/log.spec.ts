import { expect, test } from "@playwright/test";
import { openDemo } from "./helpers";

test("ändringsloggen visar vem som gjorde vad och går att kontrollera", async ({ page }) => {
  await openDemo(page);
  await page.goto("/log");
  await expect(page.getByRole("heading", { name: "Ändringslogg", level: 1 })).toBeVisible();
  const entries = page.getByRole("main").getByRole("listitem");
  await expect(entries.filter({ hasText: "Skapade företaget Lindqvist Mekaniska" })).toContainText("Hela företaget");
  await expect(entries.filter({ hasText: "Lade till Rut Sand (Läsare)" })).toContainText("Demo");
  const action = entries.filter({ hasText: 'Lade till åtgärden "Byt ut den trasiga stegen i lagret"' });
  await expect(action).toContainText("Ansvarig");
  await expect(action).toContainText("Johan Berg");
  await expect(action).toContainText("Den är avspärrad men står kvar.");
  // Lösenord och nycklar står aldrig i loggen.
  await expect(page.getByRole("main")).not.toContainText("passwordHash");
  await expect(page.getByRole("main")).not.toContainText("argon2");

  await page.getByRole("button", { name: "Kontrollera loggen" }).click();
  const result = page.getByRole("status");
  await expect(result).toContainText(/Loggen är hel: \d+ rader kontrollerade\./);
  await expect(result).toContainText(/[0-9a-f]{64}/);
});
