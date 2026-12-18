import { expect, test } from "@playwright/test";
import { newCompany, openCustomer, OWNER_KEY, unique } from "./helpers";

// Ägarsidan (docs/demo.md): lägesraden, flikarna, kundlistan med sök och val, och kundens egen sida.

test("ägarsidan: lägesraden, flikarna, sök i kundlistan och kundens egen sida", async ({ page }) => {
  test.setTimeout(90_000);
  const company = unique(page, "Sökbolaget");
  const email = await newCompany(page, { company, admin: "Siv Sök" });
  await page.goto("/settings");
  await page.getByRole("main").getByRole("button", { name: "Logga ut" }).click();

  // Översikten är första fliken: fyra rutor som säger om något behöver ägaren.
  await page.goto("/owner");
  await page.getByLabel("Nyckel").fill(OWNER_KEY);
  await page.getByRole("button", { name: "Öppna", exact: true }).click();
  const tabs = page.getByRole("navigation", { name: "Ägarsidans delar" });
  await expect(tabs.getByRole("link")).toHaveText([/^Översikt/, /^Kunder/, /^Demo/, /^Drift/, /^Inställningar/]);
  await expect(tabs.getByRole("link", { name: "Översikt" })).toHaveAttribute("aria-current", "page");
  const now = page.getByRole("region", { name: "Att göra nu" });
  await expect(now.getByRole("listitem")).toHaveCount(4);
  await expect(now).toContainText("Nya anmälningar");
  await expect(now).toContainText("Går ut snart");
  await expect(now).toContainText("Morgonkörningen");
  // Bara översikten visas: kundlistan och larmen ligger på sina flikar.
  await expect(page.getByRole("region", { name: "Företag" })).toHaveCount(0);
  await now.getByRole("link", { name: /Larm/ }).click();
  await expect(tabs.getByRole("link", { name: /^Drift/ })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("region", { name: "Larm" })).toBeVisible();
  await tabs.getByRole("link", { name: "Inställningar" }).click();
  await expect(page.getByRole("region", { name: "Uppgifter om leverantören" })).toBeVisible();

  // Kundlistan: sök på namn eller en användares e-post, och välj läge.
  await tabs.getByRole("link", { name: /^Kunder/ }).click();
  const list = page.getByRole("region", { name: "Företag" });
  await list.getByLabel("Sök företag").fill("finns-verkligen-inte");
  await list.getByRole("button", { name: "Sök", exact: true }).click();
  await expect(list).toContainText("Inget företag stämmer med sökningen.");
  await list.getByLabel("Sök företag").fill(company.slice(0, 8).toUpperCase());
  await list.getByRole("button", { name: "Sök", exact: true }).click();
  await expect(list.getByRole("link", { name: `Öppna ${company}` })).toBeVisible();
  await list.getByLabel("Sök företag").fill(email);
  await list.getByRole("button", { name: "Sök", exact: true }).click();
  await expect(list).toContainText("Visar 1 av");
  // Listan över borttagna företag står i samma del: räkna bara de som går att öppna.
  await expect(list.getByRole("link", { name: /^Öppna / })).toHaveCount(1);
  // Valet av läge behåller sökningen. Företaget är aktivt, inte på prov.
  await list.getByRole("link", { name: /^Prov \(/ }).click();
  await expect(list).toContainText("Inget företag stämmer med sökningen.");
  await expect(list.getByLabel("Sök företag")).toHaveValue(email);
  await list.getByRole("link", { name: /^Aktiva \(/ }).click();
  await expect(list.getByRole("link", { name: /^Öppna / })).toHaveCount(1);

  // Kundens sida: uppgifterna och användarna. Ett prov som går ut om en vecka syns sedan på översikten.
  const main = await openCustomer(page, company);
  const facts = page.getByRole("region", { name: "Uppgifter" });
  await expect(facts).toContainText("Allmänt företag");
  await expect(facts).toContainText("Tills vidare");
  await expect(facts).toContainText("Dokument");
  const person = page.getByRole("region", { name: "Användare" }).getByRole("listitem");
  await expect(person).toHaveCount(1);
  await expect(person).toContainText("Siv Sök");
  await expect(person).toContainText(email);
  await expect(person.getByRole("button", { name: /Stäng av tvåstegsinloggningen/ })).toHaveCount(0);
  const week = new Date(Date.now() + 7 * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });
  const status = page.getByRole("region", { name: "Ändra läge" });
  await status.getByLabel("Läge").selectOption({ label: "Prov" });
  await status.getByLabel("Till och med (frivilligt)").fill(week);
  await status.getByLabel("Din egen anteckning (visas aldrig för kunden)").fill("Ringer på måndag");
  await status.getByRole("button", { name: "Spara läget" }).click();
  await expect(status.getByRole("status")).toHaveText("Sparat.");
  await expect(main).toContainText(`Går ut ${week}`);
  await expect(main).toContainText("Ringer på måndag");
  await page.goto("/owner");
  await expect(page.getByRole("region", { name: "Kunderna" }).getByRole("listitem").filter({ hasText: company })).toContainText(`Går ut ${week}`);
  await page.getByRole("region", { name: "Att göra nu" }).getByRole("link", { name: /Går ut snart/ }).click();
  await expect(page.getByRole("region", { name: "Företag" }).getByRole("link", { name: `Öppna ${company}` })).toBeVisible();

  // Städar: tillbaka till aktiv utan datum, så att inget står som på väg att gå ut för andra tester.
  await openCustomer(page, company);
  await status.getByLabel("Läge").selectOption({ label: "Aktiv" });
  await status.getByLabel("Till och med (frivilligt)").fill("");
  await status.getByLabel("Din egen anteckning (visas aldrig för kunden)").fill("");
  await status.getByRole("button", { name: "Spara läget" }).click();
  await expect(status.getByRole("status")).toHaveText("Sparat.");
  const customerUrl = page.url();
  await page.getByRole("button", { name: "Lås sidan" }).click();
  // Vänta tills sidan är låst innan adressen prövas: annars hinner testet före låsningen.
  await expect(page.getByLabel("Nyckel")).toBeVisible();
  // Låst: kundens sida leder till nyckeln, och visar inget.
  await page.goto(customerUrl);
  await expect(page.getByLabel("Nyckel")).toBeVisible();
  await expect(page.getByText(company)).toHaveCount(0);
});
