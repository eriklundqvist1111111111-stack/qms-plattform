import { expect, test } from "@playwright/test";
import { newCompany, unique } from "./helpers";

// Avvikelser med nivån Utökad (docs/avvikelser.md): ärendet klassas med typ av händelse och allvarlighet innan
// det utreds, får en dag då det ska vara klart, och kan avfärdas. Nivån väljs under Inställningar → Moduler.

const iso = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

test("utökade avvikelser: välj nivån, klassa, ändra klassningen, avfärda, och tillbaka till Enkel", async ({ page }) => {
  test.setTimeout(90_000);
  await newCompany(page, { company: unique(page, "Flygföretaget"), admin: "Rut Rektor" });

  // Nivån väljs på modulens kort, och är Enkel från början.
  await page.goto("/settings/modules");
  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Avvikelser och rapporter" }) });
  await expect(card.getByRole("switch", { name: "Stäng av Avvikelser och rapporter" })).toBeVisible();
  const level = card.getByRole("radiogroup", { name: "Nivå: Avvikelser och rapporter" });
  await expect(level.getByRole("radio", { name: "Enkel" })).toBeChecked();
  await expect(card).toContainText("Varje ärende klassas med typ av händelse och allvarlighet");

  const report = async (text: string) => {
    await page.goto("/reports/new");
    await page.getByLabel("Vad har hänt?").fill(text);
    await page.getByRole("button", { name: "Lägg in ärendet" }).click();
    await expect(page.getByRole("region", { name: "Rapporten" })).toContainText(text);
    return page.url();
  };

  // Med Enkel är allt som förut: ta hand om, utan klassning.
  await report("Olja på golvet vid porten");
  await expect(page.getByRole("region", { name: "Ta hand om ärendet" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Klassa ärendet" })).toHaveCount(0);

  await page.goto("/settings/modules");
  await level.getByRole("radio", { name: "Utökad" }).click();
  await expect(level.getByRole("radio", { name: "Utökad" })).toBeChecked();

  // Ett nytt ärende ska klassas, och går inte att ta hand om eller lämna till kontroll innan dess.
  const first = await report("En stege välte nära en kollega");
  const state = page.getByRole("region", { name: "Läget" });
  await expect(state).toContainText("Inte klassat");
  await expect(page.getByRole("region", { name: "Ta hand om ärendet" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Lämna till kontroll" })).toHaveCount(0);
  const classify = page.getByRole("region", { name: "Klassa ärendet" });
  await expect(classify).toContainText("Låg 30 dagar, Medel 14, Hög 7 och Kritisk 1 dag.");
  await classify.getByLabel("Typ av händelse").selectOption({ label: "Tillbud" });
  await classify.getByLabel("Allvarlighet").selectOption({ label: "Hög" });
  await classify.getByRole("button", { name: "Klassa ärendet" }).click();
  await expect(state).toContainText("Pågår");
  await expect(state).toContainText("Tillbud · Hög");
  await expect(state).toContainText(`Klart senast: ${iso(7)}`);
  await expect(state).toContainText("Rut Rektor");
  await expect(page.getByRole("region", { name: "Rapporten" })).toContainText("Typ av händelse");
  await expect(page.getByRole("region", { name: "Lämna till kontroll" })).toBeVisible();

  // Klassningen går att ändra. Dagen räknas från den första klassningen.
  await page.getByText("Ändra klassningen").click();
  const again = page.getByRole("region", { name: "Klassning och avfärdande" });
  await again.getByLabel("Typ av händelse").selectOption({ label: "Allvarligt tillbud" });
  await again.getByLabel("Allvarlighet").selectOption({ label: "Kritisk" });
  await again.getByRole("button", { name: "Spara klassningen" }).click();
  await expect(state).toContainText("Allvarligt tillbud · Kritisk");
  await expect(state).toContainText(`Klart senast: ${iso(1)}`);

  // Listan visar klassningen.
  await page.goto("/reports");
  const row = page.getByRole("row").filter({ hasText: "En stege välte nära en kollega" });
  await expect(row).toContainText("Allvarligt tillbud · Kritisk");
  await expect(page.getByRole("row").filter({ hasText: "Olja på golvet vid porten" })).toContainText("Inte klassat");

  // Avfärda något som inte var en avvikelse: en orsak krävs, och ärendet stängs utan åtgärd.
  await report("Testar bara QR-koden");
  await page.getByText("Avfärda ärendet").click();
  const dismiss = page.getByRole("region", { name: "Klassning och avfärdande" });
  await dismiss.getByRole("button", { name: "Avfärda" }).click();
  await expect(dismiss.getByLabel("Varför avfärdas det?")).toBeFocused();
  await dismiss.getByLabel("Varför avfärdas det?").fill("Skickad av misstag");
  await dismiss.getByRole("button", { name: "Avfärda" }).click();
  await expect(state).toContainText("Avfärdat");
  await expect(state).toContainText("Skickad av misstag");
  await expect(page.getByRole("region", { name: "Klassa ärendet" })).toHaveCount(0);
  // Öppnas det igen är det inte längre avfärdat, och ska klassas.
  await page.getByRole("button", { name: "Öppna ärendet igen" }).click();
  await expect(state).toContainText("Pågår");
  await expect(state).not.toContainText("Avfärdat");
  await expect(page.getByRole("region", { name: "Klassa ärendet" })).toBeVisible();

  // Ändringsloggen säger vad som hände, med ord i stället för koder.
  await page.goto("/log");
  const main = page.getByRole("main");
  await expect(main.getByText(/^Klassade ärende \d+$/).first()).toBeVisible();
  await expect(main.getByText(/^Avfärdade ärende \d+$/).first()).toBeVisible();
  await expect(main).toContainText("Avvikelser och rapporter: Utökad");

  // Tillbaka till Enkel: klassningen står kvar på ärendet, men inget nytt behöver klassas.
  await page.goto("/settings/modules");
  await level.getByRole("radio", { name: "Enkel" }).click();
  await expect(level.getByRole("radio", { name: "Enkel" })).toBeChecked();
  await page.goto(first);
  await expect(state).toContainText("Allvarligt tillbud · Kritisk");
  await expect(page.getByText("Ändra klassningen")).toHaveCount(0);
  await report("Trasig lampa i trappan");
  await expect(page.getByRole("region", { name: "Ta hand om ärendet" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Klassa ärendet" })).toHaveCount(0);
});
