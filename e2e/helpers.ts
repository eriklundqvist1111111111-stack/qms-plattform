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

/** Ägarsidans nyckel i testerna (scripts/e2e-local.sh). */
export const OWNER_KEY = "e2e-agarnyckel-0123456789";

/**
 * Lägger upp ett eget företag på ägarsidan och loggar in som dess ansvariga. För tester som ändrar
 * handlingsplanen eller något annat som demons tester räknar med. Svarar med den ansvarigas e-post.
 */
export async function newCompany(page: Page, opts: { company: string; admin: string; pack?: string }): Promise<string> {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 10_000)}@test.invalid`;
  await page.goto("/owner?tab=customers");
  await page.getByLabel("Nyckel").fill(OWNER_KEY);
  await page.getByRole("button", { name: "Öppna", exact: true }).click();
  await page.getByText("+ Lägg upp ett nytt företag").click();
  await page.getByLabel("Företagets namn").fill(opts.company);
  await page.getByLabel("Den ansvarigas namn").fill(opts.admin);
  await page.getByLabel("Den ansvarigas e-post").fill(email);
  if (opts.pack) await page.getByLabel("Paket").selectOption({ label: opts.pack });
  await page.getByRole("button", { name: "Lägg upp företaget" }).click();
  const link = await page.getByLabel(`Länk till ${opts.company}`).inputValue();
  await page.getByRole("button", { name: "Lås sidan" }).click();
  await page.goto(new URL(link).pathname);
  await page.getByLabel("Lösenord (minst 12 tecken)").fill("testets-losenord-1");
  await page.getByLabel("Samma lösenord igen").fill("testets-losenord-1");
  await page.getByRole("button", { name: "Spara och logga in" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  return email;
}

/**
 * Öppnar en kunds sida på ägarsidan (med nyckeln, om sidan är låst). Svarar med sidans huvuddel, där läget,
 * uppgifterna och användarna finns.
 */
export async function openCustomer(owner: Page, company: string) {
  await owner.goto("/owner?tab=customers");
  const list = owner.getByRole("region", { name: "Företag" });
  await expect(owner.getByLabel("Nyckel").or(list)).toBeVisible();
  if (!(await list.isVisible())) {
    await owner.getByLabel("Nyckel").fill(OWNER_KEY);
    await owner.getByRole("button", { name: "Öppna", exact: true }).click();
  }
  await list.getByRole("link", { name: `Öppna ${company}` }).click();
  await expect(owner.getByRole("heading", { name: company, level: 1 })).toBeVisible();
  return owner.getByRole("main");
}
