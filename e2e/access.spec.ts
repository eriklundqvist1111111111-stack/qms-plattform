import { expect, test } from "@playwright/test";
import { demoLink, nav, openDemo } from "./helpers";

// Behörighet per roll (docs/grunden.md): den ansvariga väljer Ser inte, Ser eller Arbetar för varje roll och
// del. Testet ändrar i demon och ställer tillbaka det efteråt.

test("behörighet per roll: en del som personalen inte ser finns inte, och en som de bara ser går inte att ändra i", async ({ page, browser }) => {
  await openDemo(page);
  const main = page.getByRole("main");
  await nav(page).getByRole("link", { name: "Inställningar" }).click();
  const card = page.getByRole("region", { name: "Behörighet per roll" });
  await expect(card).toContainText("Alla roller har det de har från början");
  await card.getByRole("link", { name: "Öppna Behörighet" }).click();
  await expect(page.getByRole("heading", { name: "Behörighet per roll", level: 1 })).toBeVisible();

  // Från början: personalen arbetar, läsaren ser. En läsare kan aldrig få arbeta.
  const staffSuppliers = page.getByLabel("Personal i Leverantörer");
  const staffDocs = page.getByLabel("Personal i Dokument och rutiner");
  await expect(staffSuppliers).toHaveValue("write");
  await expect(page.getByLabel("Läsare i Leverantörer")).toHaveValue("read");
  await expect(page.getByLabel("Läsare i Leverantörer").getByRole("option")).toHaveText(["Ser inte", "Ser"]);

  const staffCtx = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
  const staff = await staffCtx.newPage();
  try {
    await staffSuppliers.selectOption({ label: "Ser inte" });
    await expect(staffSuppliers).toHaveAttribute("aria-busy", "false");
    await staffDocs.selectOption({ label: "Ser" });
    await expect(staffDocs).toHaveAttribute("aria-busy", "false");
    await page.reload();
    await expect(staffSuppliers).toHaveValue("none");
    await expect(staffDocs).toHaveValue("read");

    // Personalen (Johan): Leverantörer finns inte, och Dokument går att läsa men inte ändra.
    await staff.goto(demoLink("staff"));
    await expect(staff).toHaveURL(/\/overview$/);
    const menu = nav(staff);
    await expect(menu.getByRole("link", { name: /^Leverantörer/ })).toHaveCount(0);
    await expect(menu.getByRole("link", { name: /^Dokument/ })).toBeVisible();
    await expect(menu.getByRole("link", { name: /^Avvikelser/ })).toBeVisible();
    await staff.goto("/suppliers");
    await expect(staff.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
    await staff.goto("/documents");
    await expect(staff.getByRole("main").locator("tbody tr")).toHaveCount(6);
    await expect(staff.getByRole("link", { name: "Nytt dokument" })).toHaveCount(0);
    // Sidan för ett nytt dokument går inte att öppna, men i en del där personalen arbetar går det som vanligt.
    await staff.goto("/documents/new");
    await expect(staff).toHaveURL(/\/overview$/);
    await staff.goto("/reports/new");
    await expect(staff.getByRole("button", { name: "Lägg in ärendet" })).toBeVisible();
    // Den ansvariga har fortfarande allt.
    await page.goto("/documents");
    await expect(page.getByRole("link", { name: "Nytt dokument" })).toBeVisible();
    await page.goto("/settings");
    await expect(page.getByRole("region", { name: "Behörighet per roll" })).toContainText("Ändrat från början på 2 ställen.");
    // Ändringsloggen säger vad som ändrades.
    await page.goto("/log");
    await expect(main).toContainText("Personal: Dokument och rutiner ser, Leverantörer ser inte");
  } finally {
    // Ställ tillbaka: andra tester räknar med att personalen ser allt.
    await page.goto("/settings/access");
    await staffSuppliers.selectOption({ label: "Arbetar" });
    await expect(staffSuppliers).toHaveAttribute("aria-busy", "false");
    await staffDocs.selectOption({ label: "Arbetar" });
    await expect(staffDocs).toHaveAttribute("aria-busy", "false");
    await staffCtx.close();
  }
  await page.reload();
  await expect(staffSuppliers).toHaveValue("write");
  await page.goto("/settings");
  await expect(page.getByRole("region", { name: "Behörighet per roll" })).toContainText("Alla roller har det de har från början");
});
