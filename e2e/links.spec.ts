import { expect, test, type Browser, type Page } from "@playwright/test";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Läslänkar (docs/grunden.md): en tidsbegränsad inloggning som läsare till en revisor eller inspektör.
// Testet lägger upp ett eget företag: i demon går det inte att skapa läslänkar.

/** Revisorn: någon utan konto, i en egen webbläsare. */
async function visitor(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  return ctx.newPage();
}

test("en läslänk släpper in en revisor som läsare, står i ändringsloggen och går att återkalla", async ({ page, browser }) => {
  const company = unique(page, "Länkföretaget");
  await newCompany(page, { company, admin: "Lisa Länk" });
  const main = page.getByRole("main");
  await page.goto("/settings");
  const box = page.getByRole("region", { name: "Läslänkar", exact: true });
  await expect(box).toContainText("En revisor eller inspektör kan få läsa utan eget konto.");
  await box.getByRole("link", { name: "Öppna Läslänkar" }).click();
  await expect(page.getByRole("heading", { name: "Läslänkar", level: 1 })).toBeVisible();
  await expect(page.getByText("Inga läslänkar är skapade.")).toBeVisible();

  // Den ansvariga skapar länken. Den visas en gång, och i appen sparas ingen kopia.
  const name = "Maria Berg, Certifiering AB";
  await page.getByLabel("Vem är länken till?").fill(name);
  await page.getByLabel("Hur många dagar ska den gälla?").fill("7");
  await page.getByRole("button", { name: "Skapa länken" }).click();
  await expect(main.getByRole("status")).toContainText(`Länken till ${name} är skapad.`);
  await expect(main.getByRole("status")).toContainText("Den visas bara nu: i appen sparas ingen kopia.");
  const link = await page.getByLabel(`Läslänk till ${name}`).inputValue();
  expect(link).toMatch(/\/l\/[A-Za-z0-9_-]{40,}$/);
  const row = page.getByRole("region", { name: "Länkarna" }).getByRole("listitem").filter({ hasText: name });
  await expect(row.getByText("Gäller", { exact: true })).toBeVisible();
  await expect(row).toContainText("Inte öppnad än");
  await expect(row).toContainText("Skapad av Lisa Länk");
  // Länken står inte kvar på sidan när den laddas om.
  await page.reload();
  await expect(page.getByLabel(`Läslänk till ${name}`)).toHaveCount(0);

  // Revisorn öppnar länken utan konto, och är inne som läsare.
  const auditor = await visitor(browser);
  await auditor.goto(new URL(link).pathname);
  await expect(auditor).toHaveURL(/\/overview$/);
  await expect(auditor.getByText(/^Du är inne med en läslänk som gäller till .+\. Du kan läsa allt, men inte ändra något\.$/)).toBeVisible();
  await nav(auditor).getByRole("link", { name: "Revision", exact: true }).click();
  await auditor.getByRole("link", { name: "Öppna listan" }).click();
  await expect(auditor.getByRole("heading", { name: "Systematiskt arbetsmiljöarbete", level: 1 })).toBeVisible();
  // Läsa, inte ändra: inga egna bedömningar, och inget i handlingsplanen.
  await expect(auditor.getByText("Gör en egen bedömning", { exact: true })).toHaveCount(0);
  await expect(auditor.getByRole("button", { name: "Lägg i handlingsplanen" })).toHaveCount(0);
  await auditor.goto("/log");
  await expect(auditor.getByText(`Skapade en läslänk till ${name}`, { exact: true })).toBeVisible();
  // Inställningarna: bara det egna, utan e-post, användare eller länkar.
  await auditor.goto("/settings");
  await expect(auditor.getByText(/^Du är inne med en läslänk som gäller till/).first()).toBeVisible();
  await expect(auditor.getByRole("main")).not.toContainText("lank.invalid");
  await expect(auditor.getByRole("region", { name: "Läslänkar", exact: true })).toHaveCount(0);
  await auditor.goto("/settings/links");
  await expect(auditor).toHaveURL(/\/overview$/);
  await auditor.goto("/reports/new");
  await expect(auditor).toHaveURL(/\/overview$/);

  // Den ansvariga ser att länken har öppnats, också i ändringsloggen, med revisorns namn.
  await page.reload();
  await expect(row).toContainText("Antal gånger öppnad: 1.");
  await page.goto("/log");
  await expect(page.getByText(`Läslänken till ${name} öppnades`, { exact: true })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: `Läslänken till ${name} öppnades` }).first()).toContainText(name);
  // Länkens läsare är ingen vanlig användare: den står inte bland användarna.
  await page.goto("/settings");
  await expect(box).toContainText("Länkar som gäller just nu: 1.");
  await expect(page.getByRole("region", { name: "Användare", exact: true })).not.toContainText("Maria Berg");

  // Återkallad: revisorn är utloggad direkt, och länken går inte att öppna igen.
  await page.goto("/settings/links");
  page.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Återkalla" }).click();
  await expect(row.getByText("Återkallad", { exact: true })).toBeVisible();
  await expect(row.getByRole("button", { name: "Återkalla" })).toHaveCount(0);
  await auditor.goto("/overview");
  await expect(auditor).toHaveURL(/\/login$/);
  await auditor.goto(new URL(link).pathname);
  await expect(auditor.getByRole("heading", { name: "Länken gäller inte längre", level: 1 })).toBeVisible();
  await auditor.goto("/l/en-nyckel-som-inte-finns");
  await expect(auditor.getByRole("heading", { name: "Länken gäller inte längre", level: 1 })).toBeVisible();
  await auditor.context().close();
  await page.goto("/log");
  await expect(page.getByText(`Återkallade läslänken till ${name}`, { exact: true })).toBeVisible();
});

test("i demon går det inte att skapa läslänkar, och bara den ansvariga ser sidan", async ({ page }) => {
  await openDemo(page);
  await page.goto("/settings/links");
  await page.getByLabel("Vem är länken till?").fill("Någon utanför");
  await page.getByRole("button", { name: "Skapa länken" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("I demon går det inte att skapa läslänkar.");
  await expect(page.getByText("Inga läslänkar är skapade.")).toBeVisible();
  for (const role of ["staff", "reader"] as const) {
    await openDemo(page, role);
    await page.goto("/settings/links");
    await expect(page).toHaveURL(/\/overview$/);
    await page.goto("/settings");
    await expect(page.getByRole("region", { name: "Läslänkar", exact: true })).toHaveCount(0);
  }
});
