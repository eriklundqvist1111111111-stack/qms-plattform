import { expect, test } from "@playwright/test";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Ändringshantering (docs/andringar.md): ett förslag bedöms med fasta frågor, en annan ansvarig godkänner med
// sitt lösenord, och det som behöver göras hamnar i handlingsplanen.

test("en ändring föreslås, bedöms och godkänns av en annan ansvarig", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const email = await newCompany(page, { company: unique(page, "Svetsbolaget"), admin: "Rut Rektor" });

  // Modulen är av från början, och finns då inte.
  await expect(nav(page).getByRole("link", { name: "Ändringar" })).toHaveCount(0);
  expect((await page.goto("/changes"))?.status()).toBe(404);
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Ändringshantering" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Ändringshantering" })).toHaveAttribute("aria-checked", "true");
  await nav(page).getByRole("link", { name: "Ändringar" }).click();
  await expect(page.getByText("Inga ändringar är inlagda än.")).toBeVisible();

  // Förslaget.
  await page.getByRole("link", { name: "Föreslå en ändring" }).click();
  await page.getByLabel("Vad gäller ändringen?").fill("Ny svets i hall B");
  await page.getByLabel("Vad ska ändras?").fill("En MIG-svets ersätter den gamla");
  await page.getByLabel("Varför?").fill("Den gamla går inte att laga");
  await page.getByLabel("När är det tänkt att göras?").fill("2027-03-01");
  await page.getByLabel("Vem håller i ändringen?").selectOption({ label: "Rut Rektor" });
  await page.getByRole("button", { name: "Lägg in förslaget" }).click();
  await expect(page.getByRole("heading", { name: "Ny svets i hall B", level: 1 })).toBeVisible();
  const change = new URL(page.url()).pathname;
  await expect(page.getByRole("region", { name: "Förslaget" })).toContainText("Föreslogs av Rut Rektor");
  await expect(page.getByRole("region", { name: "Stegen" }).locator("li[aria-current=step]")).toContainText("2. Bedömning");
  // Det står på översikten att förslaget ska bedömas.
  await page.goto("/overview");
  await expect(page.getByRole("region", { name: "Gör det här först" })).toContainText("Bedöm ändringen Ä-1 Ny svets i hall B");

  // Bedömningen: ett Ja ska ha en rad om vad som behöver göras.
  await page.goto(change);
  const assess = page.getByRole("region", { name: "Bedömning" });
  const groups = assess.getByRole("group");
  await expect(groups).toHaveCount(5);
  for (let i = 0; i < 5; i++) await groups.nth(i).getByRole("radio", { name: "Nej" }).check();
  await groups.nth(0).getByRole("radio", { name: "Ja" }).check();
  await groups.nth(1).getByRole("radio", { name: "Ja" }).check();
  await groups.nth(0).getByLabel("Vad behöver göras?").fill("Skriv om svetsinstruktionen");
  await assess.getByRole("button", { name: "Spara bedömningen" }).click();
  // Webbläsaren stoppar: fältet under den andra frågan är tomt.
  await expect(groups.nth(1).getByLabel("Vad behöver göras?")).toBeFocused();
  await groups.nth(1).getByLabel("Vad behöver göras?").fill("Riskbedöm svetsröken");
  await assess.getByLabel("Vad kan gå fel, och hur undviker ni det?").fill("Röken kan bli värre än i dag");
  await assess.getByRole("button", { name: "Spara bedömningen" }).click();
  await expect(assess).toContainText("Ja: Riskbedöm svetsröken");
  await expect(assess).toContainText("Bedömd av Rut Rektor");
  // Den som föreslog kan inte godkänna själv.
  const approve = page.getByRole("region", { name: "Godkännande" });
  await expect(approve).toContainText("Du föreslog ändringen, och kan därför inte godkänna den själv.");
  await expect(approve).toContainText("Det finns ingen annan ansvarig som kan godkänna.");
  await expect(approve.getByRole("button", { name: "Skriv under och godkänn" })).toHaveCount(0);
  // Inget ligger i handlingsplanen än.
  await page.goto("/plan");
  await expect(page.getByRole("main")).not.toContainText("Riskbedöm svetsröken");

  // En ansvarig till bjuds in, och godkänner med sitt lösenord.
  await page.goto("/settings");
  await page.getByText("+ Bjud in en användare").click();
  await page.getByLabel("Namn", { exact: true }).fill("Omar Said");
  await page.getByLabel("E-post", { exact: true }).fill(`omar-${email}`);
  await page.getByLabel("Roll", { exact: true }).selectOption("ADMIN");
  await page.getByRole("button", { name: "Skapa inbjudan" }).click();
  const invite = await page.getByLabel("Länk till inbjudan").inputValue();
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto(new URL(invite).pathname);
  await p2.getByLabel("Lösenord (minst 12 tecken)").fill("omars-losenord-22");
  await p2.getByLabel("Samma lösenord igen").fill("omars-losenord-22");
  await p2.getByRole("button", { name: "Spara och logga in" }).click();
  await expect(p2).toHaveURL(/\/overview$/);
  const todo2 = p2.getByRole("region", { name: "Gör det här först" });
  await expect(todo2).toContainText("Godkänn ändringen Ä-1 Ny svets i hall B");
  await todo2.getByRole("link", { name: /Godkänn ändringen Ä-1/ }).click();
  const approve2 = p2.getByRole("region", { name: "Godkännande" });
  await approve2.getByLabel("Ditt lösenord").fill("fel-losenord-123");
  await approve2.getByRole("button", { name: "Skriv under och godkänn" }).click();
  await expect(approve2.locator("p[role=alert]")).toHaveText("Lösenordet stämmer inte.");
  await approve2.getByLabel("Ditt lösenord").fill("omars-losenord-22");
  await approve2.getByRole("button", { name: "Skriv under och godkänn" }).click();
  const doing = p2.getByRole("region", { name: "Det som ska göras" });
  await expect(doing).toContainText("Godkänd av Omar Said");
  await expect(doing).toContainText("0 av 2 klara");
  await expect(doing).toContainText("Ä-1 Ny svets i hall B: Skriv om svetsinstruktionen");
  await expect(p2.getByRole("region", { name: "Stegen" }).locator("li[aria-current=step]")).toContainText("4. Genomförande");
  await expect(approve2).toHaveCount(0);
  // Åtgärderna ligger i handlingsplanen, hos den som håller i ändringen.
  await doing.getByRole("link", { name: "Öppna handlingsplanen" }).click();
  const row = p2.getByRole("main").getByRole("listitem").filter({ hasText: "Riskbedöm svetsröken" });
  await expect(row).toContainText("Ändringshantering");
  await expect(row).toContainText("Rut Rektor");
  // En godkänd ändring går inte att ändra.
  await p2.goto(change);
  await expect(p2.getByText("Ändra förslaget")).toHaveCount(0);
  await expect(p2.getByText("Ändra bedömningen")).toHaveCount(0);

  // Ett förslag till: Omar föreslår, Rut bedömer och avslår.
  await p2.goto("/changes/new");
  await p2.getByLabel("Vad gäller ändringen?").fill("Nattskift i måleriet");
  await p2.getByLabel("Vad ska ändras?").fill("Två skift under vintern");
  await p2.getByRole("button", { name: "Lägg in förslaget" }).click();
  await expect(p2.getByRole("heading", { name: "Nattskift i måleriet", level: 1 })).toBeVisible();
  const second = new URL(p2.url()).pathname;
  await other.close();
  await page.goto(second);
  for (let i = 0; i < 5; i++) await groups.nth(i).getByRole("radio", { name: "Nej" }).check();
  await assess.getByRole("button", { name: "Spara bedömningen" }).click();
  await page.getByText("Avslå ändringen").click();
  await page.getByLabel("Varför avslås den?").fill("Ventilationen räcker inte");
  await page.getByRole("button", { name: "Avslå", exact: true }).click();
  await expect(page.getByRole("region", { name: "Avslagen" })).toContainText("Ventilationen räcker inte");
  // Listan visar det som pågår, och de avslagna när man ber om dem.
  await page.goto("/changes");
  await expect(page.getByRole("row").filter({ hasText: "Ny svets i hall B" })).toContainText("Godkänd, genomförs");
  await expect(page.getByRole("row").filter({ hasText: "Nattskift i måleriet" })).toHaveCount(0);
  await page.getByRole("link", { name: "Visa även avslagna" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Nattskift i måleriet" })).toContainText("Avslagen");
  await page.goto("/log");
  await expect(page.getByRole("main")).toContainText("Godkände ändringen Ä-1 Ny svets i hall B");

  // Stängs modulen av syns den inte, men åtgärderna ligger kvar i handlingsplanen.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Ändringshantering" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Ändringshantering" })).toHaveAttribute("aria-checked", "false");
  await expect(nav(page).getByRole("link", { name: "Ändringar" })).toHaveCount(0);
  for (const path of ["/changes", "/changes/new", change]) expect((await page.goto(path))?.status(), path).toBe(404);
  await page.goto("/plan");
  await expect(page.getByRole("main")).toContainText("Riskbedöm svetsröken");
});

test("demon har två ändringar, och personalen får föreslå men inte bedöma", async ({ page }) => {
  await openDemo(page, "staff");
  await nav(page).getByRole("link", { name: "Ändringar" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Byte av städleverantör" })).toContainText("Godkänd, genomförs");
  await page.getByRole("link", { name: "Visa även avslagna" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Nattskift i måleriet" })).toContainText("Avslagen");
  await expect(page.getByRole("link", { name: "Föreslå en ändring" })).toBeVisible();
  await page.getByRole("link", { name: "Byte av städleverantör" }).click();
  await expect(page.getByRole("region", { name: "Det som ska göras" })).toContainText("Bedömningen gav inget som behöver göras");
  await expect(page.getByRole("region", { name: "Bedömning" })).toContainText("Den nya leverantören får nycklar först när avtalet är påskrivet.");
});
