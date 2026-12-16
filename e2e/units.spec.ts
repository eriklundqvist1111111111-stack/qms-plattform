import { expect, test } from "@playwright/test";
import { nav, newCompany, unique } from "./helpers";

// Flera enheter (docs/grunden.md): den ansvariga lägger till en enhet, blir ansvarig där med samma inloggning,
// och byter mellan enheterna. Varje enhet har sina egna uppgifter. Testet lägger upp ett eget företag.

test("en enhet till: lägga till, byta, och enheterna har var sin handlingsplan", async ({ page }) => {
  const company = unique(page, "Förskolorna");
  const email = await newCompany(page, { company, admin: "Rut Rektor", pack: "Förskola" });
  const main = page.getByRole("main");
  const menu = nav(page);

  // Från början: en enhet, och ingen länk för att byta.
  await expect(page.getByRole("link", { name: /Byt enhet/ })).toHaveCount(0);
  await menu.getByRole("link", { name: "Inställningar" }).click();
  const card = page.getByRole("region", { name: "Enheter" });
  await expect(card).toContainText("Företaget har en enhet.");
  await card.getByRole("link", { name: "Öppna Enheter" }).click();
  await expect(page.getByRole("heading", { name: "Enheter", level: 1 })).toBeVisible();
  const list = page.getByRole("region", { name: "Företagets enheter" });
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list.getByRole("listitem")).toContainText("Du är här");

  // En åtgärd på den första enheten.
  await page.goto("/plan");
  await page.getByText("+ Lägg till en åtgärd").click();
  await page.getByLabel("Vad ska göras?").fill("Laga grinden på första enheten");
  await page.getByRole("button", { name: "Lägg till", exact: true }).click();
  await expect(main).toContainText("Laga grinden på första enheten");

  // En enhet till. Den som lägger till den blir ansvarig där, och kan byta dit direkt.
  await page.goto("/settings/units");
  const add = page.getByRole("region", { name: "Lägg till en enhet" });
  await add.getByLabel("Enhetens namn").fill("Förskolan Linden");
  await add.getByRole("button", { name: "Lägg till enheten" }).click();
  await expect(add.getByRole("status")).toContainText("Enheten Förskolan Linden är tillagd.");
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list.getByRole("listitem").filter({ hasText: "Förskolan Linden" })).toContainText("Användare: 1. Din roll: Ansvarig.");
  // Samma namn en gång till går inte.
  await add.getByLabel("Enhetens namn").fill("förskolan linden");
  await add.getByRole("button", { name: "Lägg till enheten" }).click();
  await expect(add.getByRole("alert")).toHaveText("Det finns redan en enhet med det namnet.");
  await list.getByRole("button", { name: "Byt till Förskolan Linden" }).click();
  await expect(page).toHaveURL(/\/overview$/);

  // På den nya enheten: enhetens namn står i menyn, handlingsplanen är tom, och dokumentens områden finns.
  const unitLink = page.getByRole("link", { name: /Förskolan Linden\. Byt enhet/ });
  await expect(unitLink).toBeVisible();
  await page.goto("/plan");
  await expect(main).not.toContainText("Laga grinden på första enheten");
  await page.getByText("+ Lägg till en åtgärd").click();
  await page.getByLabel("Vad ska göras?").fill("Köp västar till Linden");
  await page.getByRole("button", { name: "Lägg till", exact: true }).click();
  await expect(main).toContainText("Köp västar till Linden");
  await page.goto("/settings");
  await expect(page.getByRole("region", { name: "Enheter" })).toContainText("Företaget har 2 enheter.");

  // Loggar man ut och in igen öppnas enheten man senast arbetade på.
  await main.getByRole("button", { name: "Logga ut" }).click();
  await page.goto("/login");
  await page.getByLabel("E-post").fill(email);
  await page.getByLabel("Lösenord").fill("testets-losenord-1");
  await page.getByRole("button", { name: "Logga in" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(unitLink).toBeVisible();
  // Ändringsloggen på den nya enheten säger att den skapades.
  await page.goto("/log");
  await expect(page.getByText("Skapade enheten Förskolan Linden", { exact: true }).first()).toBeVisible();

  // Byt tillbaka: sidan Byt enhet visar bådas namn och rollen, och den första enheten har sin egen plan.
  await unitLink.click();
  await expect(page.getByRole("heading", { name: "Byt enhet", level: 1 })).toBeVisible();
  const mine = main.getByRole("listitem");
  await expect(mine).toHaveCount(2);
  await expect(mine.filter({ hasText: "Förskolan Linden" })).toContainText("Du är här");
  await main.getByRole("button", { name: `Byt till ${company}` }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await page.goto("/plan");
  await expect(main).toContainText("Laga grinden på första enheten");
  await expect(main).not.toContainText("Köp västar till Linden");
});
