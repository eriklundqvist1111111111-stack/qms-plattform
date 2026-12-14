import { expect, test } from "@playwright/test";
import { nav, openDemo } from "./helpers";

test("en avstängd modul syns inte i menyn och dess sida finns inte", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Inställningar" }).click();
  await page.getByRole("link", { name: "Öppna Moduler" }).click();
  await expect(page.getByRole("heading", { name: "Moduler", level: 1 })).toBeVisible();
  await expect(page.getByText("Grunden är alltid på")).toBeVisible();

  // Påslagen från början i demon.
  const toggle = page.getByRole("switch", { name: /Exempelmodul/ });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(toggle).toHaveText("På");
  await expect(nav(page).getByRole("link", { name: "Exempel" })).toBeVisible();
  await nav(page).getByRole("link", { name: "Exempel" }).click();
  await expect(page.getByRole("heading", { name: "Exempelmodul", level: 1 })).toBeVisible();

  // Stäng av: menyvalet försvinner och sidan finns inte.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Exempelmodul" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Exempelmodul" })).toHaveAttribute("aria-checked", "false");
  await expect(page.getByRole("switch", { name: "Slå på Exempelmodul" })).toHaveText("Av");
  await expect(nav(page).getByRole("link", { name: "Exempel" })).toHaveCount(0);
  const gone = await page.goto("/example");
  expect(gone?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByText("0 av 1 moduler är på.")).toBeVisible();

  // Slå på igen: allt är tillbaka.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Exempelmodul" }).click();
  await expect(nav(page).getByRole("link", { name: "Exempel" })).toBeVisible();
  await page.goto("/example");
  await expect(page.getByRole("heading", { name: "Exempelmodul", level: 1 })).toBeVisible();

  // Båda ändringarna står i ändringsloggen, med modulens namn.
  await page.goto("/log");
  const entries = page.getByRole("main").getByRole("listitem").filter({ hasText: "Ändrade företagets inställningar" });
  await expect(entries.first()).toContainText("Moduler");
  await expect(entries.first()).toContainText("Exempelmodul");
  await expect(entries.first()).toContainText("Anna Ek");
});

test("bara den ansvariga kan slå på och av moduler", async ({ page }) => {
  await openDemo(page, "staff");
  await page.goto("/settings/modules");
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("link", { name: "Öppna Moduler" })).toHaveCount(0);
});
