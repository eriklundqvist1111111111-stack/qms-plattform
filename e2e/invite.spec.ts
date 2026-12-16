import { expect, test } from "@playwright/test";
import { nav } from "./helpers";

// Ett eget företag (inte demon) som scripts/e2e-local.sh skapar, med en inbjudan till den ansvariga.
const link = process.env.E2E_INVITE_LINK ?? "";

test("inbjudan, första inloggningen och att bjuda in en kollega", async ({ page, browser }) => {
  test.skip(!link, "E2E_INVITE_LINK saknas (körs via scripts/e2e-local.sh)");
  const path = new URL(link).pathname;
  await page.goto(path);
  await expect(page.getByRole("heading", { name: "Välkommen, E2E Ansvarig!" })).toBeVisible();
  const email = (await page.getByText(/Du loggar in med/).textContent())!.match(/e2e-\w+@test\.invalid/)![0];

  // Lösenordet måste vara långt nog och lika i båda fälten.
  await page.getByLabel("Lösenord (minst 12 tecken)").fill("kort");
  await page.getByLabel("Samma lösenord igen").fill("kort");
  await page.getByRole("button", { name: "Spara och logga in" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Lösenordet måste ha minst 12 tecken.");
  await page.getByLabel("Lösenord (minst 12 tecken)").fill("ett-langt-losenord-1");
  await page.getByLabel("Samma lösenord igen").fill("ett-annat-losenord-2");
  await page.getByRole("button", { name: "Spara och logga in" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Lösenorden är inte lika.");
  await page.getByLabel("Samma lösenord igen").fill("ett-langt-losenord-1");
  await page.getByRole("button", { name: "Spara och logga in" }).click();

  // Ett nytt företag börjar utan demons banderoll, med modulerna i sitt paket (Bara dokumenten) och med
  // guiden överst på översikten. Det som inte hör till paketet finns inte.
  await expect(page).toHaveURL(/\/overview$/);
  const first = page.getByRole("region", { name: "Gör det här först" }).getByRole("listitem");
  await expect(first).toHaveCount(1);
  await expect(first).toContainText("Börja med Kom igång-guiden");
  await expect(first).toContainText("6 frågor kvar.");
  await expect(page.getByText("Det här är en demo")).toHaveCount(0);
  await expect(nav(page).getByRole("link", { name: "Avvikelser" })).toHaveCount(0);
  await page.goto("/reports");
  await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  await page.goto("/settings/modules");
  await expect(page.getByRole("heading", { name: "Ert paket: Bara dokumenten" })).toBeVisible();
  await expect(page.getByRole("switch", { name: "Stäng av Dokument och rutiner" })).toBeVisible();
  await expect(page.getByRole("switch", { name: "Slå på Året" })).toBeVisible();
  // Dokumenten har paketets förslag på områden och typer att börja med.
  await nav(page).getByRole("link", { name: "Dokument" }).click();
  await expect(page.getByText("Inga dokument i registret än.")).toBeVisible();
  await expect(page.getByText("Lägg in ert första dokument, så visar appen när det ska granskas.")).toBeVisible();
  await page.getByRole("link", { name: "Nytt dokument" }).click();
  await expect(page.getByLabel("Område").locator("option")).toHaveText(["Arbetsmiljö", "Kvalitet"]);
  await expect(page.getByLabel("Typ").locator("option")).toHaveText(["Blankett", "Instruktion", "Manual", "Policy", "Rutin"]);
  await page.getByLabel("ID-nummer").fill("pol-001");
  await page.getByLabel("Titel").fill("Kvalitetspolicy");
  await page.getByLabel("Signerad").fill("2025-01-10");
  await page.getByRole("button", { name: "Lägg in dokumentet" }).click();
  await expect(page.getByRole("heading", { name: "Kvalitetspolicy", level: 1 })).toBeVisible();
  // Granskningen skulle ha gjorts för länge sedan: dokumentet står överst på översikten.
  await page.goto("/overview");
  await expect(page.getByRole("region", { name: "Gör det här först" }).getByRole("listitem").first()).toContainText("POL-001 Kvalitetspolicy ska granskas");

  // Bjud in en kollega: länken visas på skärmen.
  await page.goto("/settings");
  await page.getByText("+ Bjud in en användare").click();
  await page.getByLabel("Namn", { exact: true }).fill("Kim Kollega");
  await page.getByLabel("E-post", { exact: true }).fill(`kollega-${email}`);
  await page.getByLabel("Roll", { exact: true }).selectOption("READER");
  await page.getByRole("button", { name: "Skapa inbjudan" }).click();
  const invite = await page.getByLabel("Länk till inbjudan").inputValue();
  expect(invite).toMatch(/\/invite\/[\w-]{20,}$/);
  const kim = page.getByRole("region", { name: "Användare" }).getByRole("listitem").filter({ hasText: "Kim Kollega" });
  await expect(kim).toContainText("Läsare");
  await expect(kim).toContainText("Har inte valt lösenord");
  // Samma e-post kan inte bjudas in två gånger.
  await page.getByLabel("Namn", { exact: true }).fill("Kim Kollega");
  await page.getByLabel("E-post", { exact: true }).fill(`kollega-${email}`);
  await page.getByRole("button", { name: "Skapa inbjudan" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Personen finns redan på enheten.");

  // Kollegan öppnar länken i en egen webbläsare.
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto(new URL(invite).pathname);
  await expect(p2.getByRole("heading", { name: "Välkommen, Kim Kollega!" })).toBeVisible();
  await p2.getByLabel("Lösenord (minst 12 tecken)").fill("kollegans-losenord-3");
  await p2.getByLabel("Samma lösenord igen").fill("kollegans-losenord-3");
  await p2.getByRole("button", { name: "Spara och logga in" }).click();
  await expect(p2).toHaveURL(/\/overview$/);
  await expect(p2.getByText("Du har läsbehörighet")).toBeVisible();
  // Länken fungerar bara en gång.
  await p2.goto(new URL(invite).pathname);
  await expect(p2.getByRole("heading", { name: "Länken gäller inte längre" })).toBeVisible();
  await other.close();

  // Logga ut och in igen med lösenordet. Den första länken gäller inte längre.
  await page.goto("/settings");
  await page.getByRole("main").getByRole("button", { name: "Logga ut" }).click();
  await page.goto(path);
  await expect(page.getByRole("heading", { name: "Länken gäller inte längre" })).toBeVisible();
  await page.goto("/login");
  await page.getByLabel("E-post").fill(email);
  await page.getByLabel("Lösenord").fill("fel-losenord-123");
  await page.getByRole("button", { name: "Logga in" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Fel e-post eller lösenord.");
  await page.getByLabel("Lösenord").fill("ett-langt-losenord-1");
  await page.getByRole("button", { name: "Logga in" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  // Allt står i företagets egen ändringslogg.
  await page.goto("/log");
  await expect(page.getByText(`${email} valde ett lösenord`, { exact: true })).toBeVisible();
  await expect(page.getByText("Skapade en inbjudan till Kim Kollega")).toBeVisible();
  await expect(page.getByText("Lindqvist Mekaniska")).toHaveCount(0);
});
