import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { codeAt } from "../src/core/totp";
import { OWNER_KEY } from "./helpers";

// Ägarsidans andra steg (docs/sakerhet.md): efter nyckeln en kod från appen. Det finns bara en ägarsida, och
// andra tester öppnar den med bara nyckeln. Därför stänger testet alltid av andra steget efter sig, direkt i
// databasen om något gick fel på vägen.

test.afterEach(async () => {
  const db = new PrismaClient();
  await db.$transaction([db.ownerTwoStep.deleteMany({}), db.ownerCode.deleteMany({}), db.ownerPass.deleteMany({})]);
  await db.$disconnect();
});

test("ägarsidans andra steg: slå på, öppna med nyckel och kod, reservkod och stäng av", async ({ page, browser }) => {
  await page.goto("/owner?tab=settings");
  await page.getByLabel("Nyckel").fill(OWNER_KEY);
  await page.getByRole("button", { name: "Öppna", exact: true }).click();
  const step = page.getByRole("region", { name: "Andra steg på ägarsidan" });
  await expect(step).toContainText("Avstängd");

  // Slå på: QR-kod, fel kod stoppas, rätt kod ger reservkoder.
  await step.getByRole("button", { name: "Slå på tvåstegsinloggning" }).click();
  await expect(step.getByRole("img", { name: "QR-kod till appen" })).toBeVisible();
  const secret = (await step.getByTestId("owner-two-step-key").textContent())!.replace(/\s/g, "");
  await step.getByLabel("Kod från appen").fill("000000");
  await step.getByRole("button", { name: "Bekräfta och slå på" }).click();
  await expect(step.locator("p[role=alert]")).toContainText("Koden stämmer inte.");
  await step.getByLabel("Kod från appen").fill(codeAt(secret, Date.now()));
  await step.getByRole("button", { name: "Bekräfta och slå på" }).click();
  const list = step.getByRole("list", { name: "Dina reservkoder" }).getByRole("listitem");
  await expect(list).toHaveCount(10);
  const codes = await list.allTextContents();
  await step.getByRole("button", { name: "Jag har sparat koderna" }).click();
  // Den här webbläsaren är fortfarande öppen: den har visat både nyckeln och koden.
  await expect(step).toContainText("Påslagen");
  await expect(step).toContainText("Reservkoder kvar: 10 av 10.");
  await expect(page.getByRole("navigation", { name: "Ägarsidans delar" })).toBeVisible();

  // En annan webbläsare: nyckeln räcker inte längre.
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto("/owner?tab=settings");
  await p2.getByLabel("Nyckel").fill(OWNER_KEY);
  await p2.getByRole("button", { name: "Öppna", exact: true }).click();
  await expect(p2.getByText("Nyckeln stämmer. Skriv nu den sexsiffriga koden från appen i din mobil.")).toBeVisible();
  await expect(p2.getByRole("navigation", { name: "Ägarsidans delar" })).toHaveCount(0);
  await expect(p2.getByRole("region", { name: "Företag" })).toHaveCount(0);
  await p2.getByLabel("Kod", { exact: true }).fill("123456");
  await p2.getByRole("button", { name: "Öppna", exact: true }).click();
  await expect(p2.locator("p[role=alert]")).toContainText("Koden stämmer inte.");
  // Nästa kod i appen (koden som slog på är förbrukad).
  await p2.getByLabel("Kod", { exact: true }).fill(codeAt(secret, Date.now() + 30_000));
  await p2.getByRole("button", { name: "Öppna", exact: true }).click();
  await expect(p2.getByRole("navigation", { name: "Ägarsidans delar" })).toBeVisible();
  // Lås och öppna igen med en reservkod.
  await p2.getByRole("button", { name: "Lås sidan" }).click();
  await p2.getByLabel("Nyckel").fill(OWNER_KEY);
  await p2.getByRole("button", { name: "Öppna", exact: true }).click();
  await p2.getByLabel("Kod", { exact: true }).fill(codes[0]!);
  await p2.getByRole("button", { name: "Öppna", exact: true }).click();
  const step2 = p2.getByRole("region", { name: "Andra steg på ägarsidan" });
  await expect(step2).toContainText("Reservkoder kvar: 9 av 10.");

  // Stäng av, mot en reservkod. Sedan räcker nyckeln igen.
  await step2.getByText("+ Stäng av").click();
  await step2.getByLabel("Kod från appen").last().fill(codes[1]!);
  await step2.getByRole("button", { name: "Stäng av tvåstegsinloggning" }).click();
  await expect(step2).toContainText("Avstängd");
  await other.close();
  const third = await browser.newContext();
  const p3 = await third.newPage();
  await p3.goto("/owner?tab=settings");
  await p3.getByLabel("Nyckel").fill(OWNER_KEY);
  await p3.getByRole("button", { name: "Öppna", exact: true }).click();
  await expect(p3.getByRole("navigation", { name: "Ägarsidans delar" })).toBeVisible();
  await third.close();
});
