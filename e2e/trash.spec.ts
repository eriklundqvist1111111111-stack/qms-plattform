import { expect, test } from "@playwright/test";
import { newCompany, unique } from "./helpers";

// Papperskorgen (docs/papperskorg.md): det som tas bort ligger kvar i 30 dagar och kan återställas.
test("papperskorgen: ett ärende och en åtgärd tas bort, syns i papperskorgen och återställs", async ({ page }) => {
  await newCompany(page, { company: unique(page, "Korgföretaget"), admin: "Petra Papper" });
  // Tom från början.
  await page.goto("/settings");
  const card = page.getByRole("region", { name: "Papperskorgen" });
  await expect(card).toContainText("Papperskorgen är tom. Det som tas bort ligger kvar där i 30 dagar.");
  await card.getByRole("link", { name: "Öppna papperskorgen" }).click();
  await expect(page.getByRole("heading", { name: "Papperskorgen", level: 1 })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Papperskorgen är tom.");

  // Ett ärende och en åtgärd läggs in.
  await page.goto("/reports/new");
  await page.getByLabel("Vad har hänt?").fill("Trasig stege i förrådet");
  await page.getByRole("button", { name: "Lägg in ärendet" }).click();
  await expect(page.getByRole("region", { name: "Rapporten" })).toContainText("Trasig stege i förrådet");
  const reportUrl = page.url();
  await page.goto("/plan");
  await page.getByText("+ Lägg till en åtgärd").click();
  await page.locator("#new-title").fill("Beställ ny stege");
  await page.getByRole("button", { name: "Lägg till", exact: true }).click();
  const row = page.getByRole("main").getByRole("listitem").filter({ hasText: "Beställ ny stege" });
  await expect(row).toBeVisible();

  // De tas bort: ärendet finns inte längre på sin adress, och åtgärden är borta ur handlingsplanen.
  page.once("dialog", (d) => d.accept());
  await row.getByText("Ändra", { exact: true }).click();
  await row.getByRole("button", { name: "Ta bort" }).click();
  await expect(row).toHaveCount(0);
  await page.goto(reportUrl);
  await page.getByText("Ta bort ärendet").first().click();
  await expect(page.getByRole("main")).toContainText("läggs i papperskorgen, där de ligger kvar i 30 dagar och kan återställas");
  await page.getByLabel("Ja, ta bort ärendet").check();
  await page.getByRole("button", { name: "Ta bort ärendet" }).click();
  await expect(page).toHaveURL(/\/reports$/);
  await expect(page.getByRole("main")).not.toContainText("Trasig stege i förrådet");
  expect((await page.goto(reportUrl))?.status()).toBe(404);

  // Papperskorgen visar båda, med vem som tog bort dem.
  await page.goto("/settings");
  await expect(card).toContainText("I papperskorgen: 2.");
  await page.goto("/settings/trash");
  const plan = page.getByRole("region", { name: "Handlingsplanen" });
  const reports = page.getByRole("region", { name: "Avvikelser och rapporter" });
  await expect(plan).toContainText("Beställ ny stege");
  await expect(plan).toContainText("av Petra Papper");
  await expect(reports).toContainText("Trasig stege i förrådet");
  await expect(reports).toContainText("Rensas");

  // Återställ båda: de är tillbaka där de var, och papperskorgen är tom.
  await reports.getByRole("button", { name: /^Återställ Ärende/ }).click();
  await expect(reports).toHaveCount(0);
  await plan.getByRole("button", { name: "Återställ Beställ ny stege" }).click();
  await expect(page.getByRole("main")).toContainText("Papperskorgen är tom.");
  expect((await page.goto(reportUrl))?.status()).toBe(200);
  await expect(page.getByRole("region", { name: "Rapporten" })).toContainText("Trasig stege i förrådet");
  await page.goto("/plan");
  await expect(row).toBeVisible();

  // Ändringsloggen säger vad som hände.
  await page.goto("/log");
  await expect(page.getByRole("main")).toContainText('Återställde åtgärden "Beställ ny stege" ur papperskorgen');
  await expect(page.getByRole("main")).toContainText("ur papperskorgen");
});
