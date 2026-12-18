import { expect, test } from "@playwright/test";
import { OWNER_KEY, unique } from "./helpers";

// Larmen (docs/sakerhet.md): ett fel på servern ger användaren en vänlig sida och hamnar på ägarsidan. Fel i
// webbläsaren skickas dit, utan kundens id i adressen.

test("larmen: ett provfel ger felsidan, syns på ägarsidan, räknas upp och kan markeras som åtgärdat", async ({ page }) => {
  await page.goto("/owner?tab=ops");
  await page.getByLabel("Nyckel").fill(OWNER_KEY);
  await page.getByRole("button", { name: "Öppna", exact: true }).click();
  const alarms = page.getByRole("region", { name: "Larm" });
  await expect(alarms).toContainText("Morgonkörningen:");
  await expect(alarms).toContainText("Inget mejl skickas om nya fel");

  // Provfelet kastas på riktigt: användaren får en vänlig sida i stället för en tom.
  await alarms.getByText("+ Prova larmet").click();
  await alarms.getByRole("button", { name: "Gör ett provfel" }).click();
  await expect(page.getByRole("heading", { name: "Något gick fel", level: 1 })).toBeVisible();
  await expect(page.getByText("Det är inte ditt fel.")).toBeVisible();
  await page.getByRole("button", { name: "Försök igen" }).click();

  // Felet står på ägarsidan, med var det hände och vad det var.
  await page.goto("/owner?tab=ops");
  const row = alarms.getByRole("listitem").filter({ hasText: "Provlarm från ägarsidan" });
  await expect(row).toContainText("/owner");
  await expect(row).toContainText("När något sparades");
  await expect(row).toContainText("Första gången");

  // En gång till: samma rad räknas upp.
  await alarms.getByText("+ Prova larmet").click();
  await alarms.getByRole("button", { name: "Gör ett provfel" }).click();
  await expect(page.getByRole("heading", { name: "Något gick fel", level: 1 })).toBeVisible();
  await page.goto("/owner?tab=ops");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(/\d+ gånger/);

  // Ett fel i webbläsaren tas emot, och adressen sparas utan id.
  const message = unique(page, "Fel i webbläsaren");
  const status = await page.evaluate(async (m) => (await fetch("/api/errors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: m, place: "/documents/cmb1x2y3z4a5b6c7d8e9f0g1h?flik=2" }) })).status, message);
  expect(status).toBe(204);
  await page.reload();
  const client = alarms.getByRole("listitem").filter({ hasText: message.replace(/\d{6,}/, "‹nummer›") });
  await expect(client).toContainText("/documents/[...]");
  await expect(client).toContainText("I webbläsaren");
  // Från en annan webbplats tas inget emot.
  const foreign = await page.request.post("/api/errors", { headers: { origin: "https://ond.example", "content-type": "application/json" }, data: { message: `Utifrån ${message}`, place: "/plan" } });
  expect(foreign.status()).toBe(204);
  await page.reload();
  await expect(alarms.getByText(`Utifrån ${message}`)).toHaveCount(0);

  // Åtgärdat: raderna försvinner ur listan.
  await row.getByRole("button", { name: "Åtgärdat" }).click();
  await expect(row).toHaveCount(0);
  await client.getByRole("button", { name: "Åtgärdat" }).click();
  await expect(client).toHaveCount(0);
  await page.getByRole("button", { name: "Lås sidan" }).click();
});
