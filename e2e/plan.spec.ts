import { expect, test } from "@playwright/test";
import { nav, openDemo, unique } from "./helpers";

test("lägga till, ändra, bocka av, ångra och ta bort en åtgärd", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Handlingsplan" }).click();
  const title = unique(page, "Kontrollera nödbelysningen");
  const row = (text: string) => page.getByRole("main").getByRole("listitem").filter({ hasText: text });

  // Utan text sparas inget.
  await page.getByText("+ Lägg till en åtgärd").click();
  await page.locator("#new-title").fill("x");
  await page.getByRole("button", { name: "Lägg till", exact: true }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Skriv vad som ska göras.");

  await page.locator("#new-title").fill(title);
  await page.locator("#new-resp").selectOption({ label: "Lena Holm" });
  await page.locator("#new-due").fill("2027-03-15");
  await page.getByRole("button", { name: "Lägg till", exact: true }).click();
  await expect(row(title)).toContainText("Egen");
  await expect(row(title)).toContainText("Lena Holm");
  await expect(row(title)).toContainText("Senast 15 mars 2027");

  // Ändra vad och vem.
  await row(title).getByText("Ändra", { exact: true }).click();
  await row(title).getByLabel("Vad ska göras?").fill(`${title} igen`);
  await row(title).getByLabel("Ansvarig").selectOption({ label: "Anna Ek" });
  await row(title).getByRole("button", { name: "Spara" }).click();
  await expect(row(`${title} igen`)).toContainText("Anna Ek");
  await expect(page.getByRole("link", { name: /^Mina \(3\)$/ })).toBeVisible();

  // Bocka av med en kommentar: åtgärden flyttar till Klara.
  await page.getByRole("button", { name: `Markera som klar: ${title} igen` }).click();
  await row(`${title} igen`).getByLabel("Hur blev det? (frivilligt)").fill("Alla lampor lyser.");
  await row(`${title} igen`).getByRole("button", { name: "Markera som klar", exact: true }).click();
  await expect(row(`${title} igen`)).toHaveCount(0);
  await page.getByRole("link", { name: /^Klara/ }).click();
  await expect(page).toHaveURL(/show=done$/);
  await expect(row(`${title} igen`)).toContainText("av Anna Ek");
  await expect(row(`${title} igen`)).toContainText("Alla lampor lyser.");

  // Ångra: tillbaka bland de öppna.
  await row(`${title} igen`).getByRole("button", { name: "Ångra" }).click();
  await expect(row(`${title} igen`)).toHaveCount(0);
  await page.getByRole("link", { name: /^Öppna/ }).click();
  await expect(row(`${title} igen`)).toBeVisible();

  // Ta bort (bara den ansvariga, och bara egna åtgärder).
  page.once("dialog", (d) => d.accept());
  await row(`${title} igen`).getByText("Ändra", { exact: true }).click();
  await row(`${title} igen`).getByRole("button", { name: "Ta bort" }).click();
  await expect(row(`${title} igen`)).toHaveCount(0);
});

test("handlingsplanen visar försenade och klara", async ({ page }) => {
  await openDemo(page);
  await page.goto("/plan?show=late");
  const rows = page.getByRole("main").getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Byt ut den trasiga stegen i lagret");
  await expect(rows.first()).toContainText("Försenad, skulle vara klar");
  await page.goto("/plan?show=done");
  await expect(rows.filter({ hasText: "Märk upp kemikalieskåpet" })).toContainText("Nya etiketter på alla hyllor.");
});
