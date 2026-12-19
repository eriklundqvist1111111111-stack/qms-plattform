import { expect, test } from "@playwright/test";
import { nav, newCompany, openCustomer, unique } from "./helpers";

// Avtalet (docs/kunder.md): ägaren bestämmer vilka moduler som ingår, och kundens ansvariga slår av och på bland
// dem. Det som inte ingår syns bara under Inställningar → Moduler, och går att fråga om.
test("avtalet: ägaren tilldelar moduler, kunden ser resten som Ingår inte och frågar om en, och ägaren ser frågan", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const company = unique(page, "Avtalsföretaget");
  await newCompany(page, { company, admin: "Alva Avtal" });
  const main = page.getByRole("main");

  // Från början ingår allt: sidan Moduler ser ut som förut, utan uppdelning, och Avvikelser är på.
  await page.goto("/settings/modules");
  await expect(main.getByRole("heading", { name: "Fler moduler" })).toHaveCount(0);
  await expect(nav(page).getByRole("link", { name: "Avvikelser", exact: true })).toBeVisible();
  // Nivån Utökad väljs för Dokument.
  await page.getByRole("radiogroup", { name: "Nivå: Dokument och rutiner" }).getByRole("radio", { name: "Utökad" }).click();
  await expect(page.getByRole("radiogroup", { name: "Nivå: Dokument och rutiner" }).getByRole("radio", { name: "Utökad" })).toBeChecked();

  // Ägaren, i en egen webbläsare: bara Dokument och Utrustning ingår, utan Utökad.
  const owner = await (await browser.newContext()).newPage();
  const customer = await openCustomer(owner, company);
  const plan = customer.getByRole("region", { name: "Ingår i avtalet" });
  await expect(customer.getByRole("region", { name: "Uppgifter" })).toContainText("Allt ingår");
  await plan.getByLabel("Allt ingår").uncheck();
  await plan.getByRole("button", { name: "Avmarkera alla" }).click();
  await plan.getByLabel("Dokument och rutiner", { exact: true }).check();
  await plan.getByLabel("Utrustning och kalibrering", { exact: true }).check();
  // När allt ingick ingick också nivån Utökad: den tas bort ur avtalet för Dokument.
  await plan.getByLabel("Nivån Utökad ingår: Dokument och rutiner").uncheck();
  await plan.getByRole("button", { name: "Spara avtalet" }).click();
  await expect(plan.getByRole("status")).toHaveText("Sparat.");
  await expect(customer.getByRole("region", { name: "Kunden har frågat efter" })).toContainText("Inga frågor om fler moduler.");

  // Hos kunden: Avvikelser är borta ur menyn, och adressen dit finns inte. Dokument är kvar, på nivån Enkel.
  await page.goto("/overview");
  await expect(nav(page).getByRole("link", { name: "Avvikelser", exact: true })).toHaveCount(0);
  await expect(nav(page).getByRole("link", { name: "Dokument", exact: true })).toBeVisible();
  expect((await page.goto("/reports"))?.status()).toBe(404);

  // Under Moduler syns allt: det som ingår med reglage, och resten märkt Ingår inte, utan reglage.
  await page.goto("/settings/modules");
  const yours = main.getByRole("list", { name: "Era moduler" });
  const more = main.getByRole("list", { name: "Fler moduler" });
  await expect(yours.getByRole("listitem").filter({ has: page.getByRole("switch") })).toHaveCount(2);
  await expect(yours.getByRole("switch", { name: "Stäng av Dokument och rutiner" })).toBeVisible();
  // Utrustning ingår men är inte påslagen: kunden slår på den själv.
  await yours.getByRole("switch", { name: "Slå på Utrustning och kalibrering" }).click();
  await expect(yours.getByRole("switch", { name: "Stäng av Utrustning och kalibrering" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Utrustning", exact: true })).toBeVisible();
  const reports = more.getByRole("listitem").filter({ hasText: "Avvikelser och rapporter" });
  await expect(reports).toContainText("Ingår inte");
  await expect(more.getByRole("switch")).toHaveCount(0);
  // Nivån Utökad för Dokument ingår inte: den går att fråga om, men inte att välja.
  const documents = yours.getByRole("listitem").filter({ hasText: "Dokument och rutiner" });
  await expect(documents).toContainText("Nivån Utökad ingår inte i ert avtal.");
  await expect(documents.getByRole("radiogroup")).toHaveCount(0);

  // Kunden frågar om Avvikelser. En gång räcker: knappen försvinner.
  await reports.getByRole("button", { name: "Fråga om Avvikelser och rapporter" }).click();
  await expect(reports.getByRole("status")).toHaveText("Tack! Vi har fått er fråga om Avvikelser och rapporter och hör av oss.");
  await expect(reports.getByRole("button")).toHaveCount(0);

  // Ägaren ser frågan på översikten och på kundens sida, lägger till modulen, och frågan är borta.
  await owner.goto("/owner?tab=overview");
  await expect(owner.getByRole("region", { name: "Frågor om fler moduler" })).toContainText(`${company}: Avvikelser och rapporter`);
  await owner.getByRole("region", { name: "Frågor om fler moduler" }).getByRole("link", { name: `${company}: Avvikelser och rapporter` }).click();
  const asks = owner.getByRole("region", { name: "Kunden har frågat efter" });
  await expect(asks).toContainText("Avvikelser och rapporter, frågat");
  await expect(asks).toContainText("av Alva Avtal");
  const plan2 = owner.getByRole("region", { name: "Ingår i avtalet" });
  await expect(plan2.getByLabel("Dokument och rutiner", { exact: true })).toBeChecked();
  await plan2.getByLabel("Avvikelser och rapporter", { exact: true }).check();
  await plan2.getByRole("button", { name: "Spara avtalet" }).click();
  await expect(plan2.getByRole("status")).toHaveText("Sparat.");
  await expect(asks).toContainText("Inga frågor om fler moduler.");

  // Nu ingår Avvikelser, avstängd: kunden slår på den själv, och den är tillbaka med det som var sparat.
  await page.goto("/settings/modules");
  await yours.getByRole("switch", { name: "Slå på Avvikelser och rapporter" }).click();
  await expect(nav(page).getByRole("link", { name: "Avvikelser", exact: true })).toBeVisible();
  expect((await page.goto("/reports"))?.status()).toBe(200);
  // Ändringsloggen säger vad ägaren gjorde.
  await page.goto("/log");
  await expect(main.getByText("Ägaren ändrade vad som ingår i avtalet").first()).toBeVisible();
  await owner.context().close();
});
