import { expect, type Page } from "@playwright/test";

/** Öppnar demon som Anna (ansvarig), eller som en annan roll: Johan (staff), Lena (safety) eller Rut (reader). */
export async function openDemo(page: Page, role?: "staff" | "safety" | "reader") {
  await page.goto(role ? `/demo?role=${role}` : "/demo");
  await expect(page).toHaveURL(/\/overview$/);
}

/** Menyn: till vänster på datorn, överst i mobilen. */
export function nav(page: Page, name = "Meny") {
  return page.getByRole("navigation", { name });
}

/** Ett namn som är unikt för körningen och skärmstorleken, så att testerna inte krockar med varandra. */
export function unique(page: Page, text: string) {
  const size = page.viewportSize();
  return `${text} ${size && size.width < 700 ? "mobil" : "dator"} ${Date.now() % 100_000}`;
}
