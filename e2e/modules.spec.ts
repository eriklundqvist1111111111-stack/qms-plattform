import { expect, test } from "@playwright/test";
import { nav, openDemo } from "./helpers";

test("en avstängd modul syns inte i menyn och dess sidor finns inte", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Inställningar" }).click();
  await page.getByRole("link", { name: "Öppna Moduler" }).click();
  await expect(page.getByRole("heading", { name: "Moduler", level: 1 })).toBeVisible();
  await expect(page.getByText("Grunden är alltid på")).toBeVisible();

  // Påslagen från början i demon.
  const toggle = page.getByRole("switch", { name: /Dokument och rutiner/ });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(toggle).toHaveText("På");
  await expect(nav(page).getByRole("link", { name: "Dokument" })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Sök dokument" })).toBeVisible();

  try {
    // Stäng av: menyvalet, sökfältet och delen på översikten försvinner, och sidorna finns inte.
    await page.getByRole("switch", { name: "Stäng av Dokument och rutiner" }).click();
    await expect(page.getByRole("switch", { name: "Slå på Dokument och rutiner" })).toHaveAttribute("aria-checked", "false");
    await expect(page.getByRole("switch", { name: "Slå på Dokument och rutiner" })).toHaveText("Av");
    await expect(nav(page).getByRole("link", { name: "Dokument" })).toHaveCount(0);
    await expect(page.getByRole("searchbox", { name: "Sök dokument" })).toHaveCount(0);
    for (const path of ["/documents", "/documents/new", "/documents/settings"]) {
      const gone = await page.goto(path);
      expect(gone?.status(), path).toBe(404);
      await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
    }
    await page.goto("/overview");
    await expect(page.getByRole("region", { name: "Kommande granskningar" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Gör det här först" })).not.toContainText("granskning");
    await page.goto("/settings");
    await expect(page.getByText("14 av 18 moduler är på.")).toBeVisible();
  } finally {
    // Slå på igen: allt är tillbaka, och dokumenten ligger kvar.
    await page.goto("/settings/modules");
    const off = page.getByRole("switch", { name: "Slå på Dokument och rutiner" });
    if (await off.count()) await off.click();
    await expect(nav(page).getByRole("link", { name: "Dokument" })).toBeVisible();
  }
  await page.goto("/documents");
  await expect(page.getByRole("main").locator("tbody tr")).toHaveCount(6);

  // Båda ändringarna står i ändringsloggen, med modulens namn.
  await page.goto("/log");
  const entries = page.getByRole("main").getByRole("listitem").filter({ hasText: "Ändrade företagets inställningar" });
  await expect(entries.first()).toContainText("Moduler");
  await expect(entries.first()).toContainText("Dokument och rutiner");
  await expect(entries.first()).toContainText("Anna Ek");
});

test("Året går att stänga av för sig, och aktiviteterna ligger kvar", async ({ page }) => {
  await openDemo(page);
  await page.goto("/settings/modules");
  await expect(page.getByRole("switch", { name: /Året/ })).toHaveAttribute("aria-checked", "true");
  await expect(nav(page).getByRole("link", { name: "Året" })).toBeVisible();
  try {
    await page.getByRole("switch", { name: "Stäng av Året" }).click();
    await expect(page.getByRole("switch", { name: "Slå på Året" })).toHaveAttribute("aria-checked", "false");
    await expect(nav(page).getByRole("link", { name: "Året" })).toHaveCount(0);
    // Dokumenten är kvar i menyn: modulerna beror inte på varandra.
    await expect(nav(page).getByRole("link", { name: "Dokument" })).toBeVisible();
    for (const path of ["/year", "/year/new"]) {
      const gone = await page.goto(path);
      expect(gone?.status(), path).toBe(404);
    }
    await page.goto("/overview");
    await expect(page.getByRole("region", { name: "Året" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Kommande granskningar" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Gör det här först" })).not.toContainText("Skyddsrond");
  } finally {
    await page.goto("/settings/modules");
    const off = page.getByRole("switch", { name: "Slå på Året" });
    if (await off.count()) await off.click();
    await expect(nav(page).getByRole("link", { name: "Året" })).toBeVisible();
  }
  await page.goto("/year");
  await expect(page.getByRole("main").locator("tbody tr")).toHaveCount(5);
});

test("bara den ansvariga kan slå på och av moduler", async ({ page }) => {
  await openDemo(page, "staff");
  await page.goto("/settings/modules");
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("link", { name: "Öppna Moduler" })).toHaveCount(0);
});
