import { expect, type Page } from "@playwright/test";

/** Den personliga demolänken som scripts/e2e-local.sh skapar. Demon är inte öppen utan länk. */
export function demoLink(role?: "staff" | "safety" | "reader"): string {
  const link = process.env.E2E_DEMO_LINK;
  if (!link) throw new Error("E2E_DEMO_LINK saknas: kör testerna med scripts/e2e-local.sh.");
  return role ? `${link}?role=${role}` : link;
}

/** Öppnar demon som Anna (ansvarig), eller som en annan roll: Johan (staff), Lena (safety) eller Rut (reader). */
export async function openDemo(page: Page, role?: "staff" | "safety" | "reader") {
  await page.goto(demoLink(role));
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
