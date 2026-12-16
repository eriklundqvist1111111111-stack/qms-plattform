import { expect, test } from "@playwright/test";
import { newCompany, unique } from "./helpers";

// Kvittens på att personalen har läst ett dokument (docs/dokument.md). Testet lägger upp ett eget företag.

test("kvittens: den ansvariga kräver kvittens, en kollega kvitterar själv och en utan inloggning skrivs in", async ({ page, browser }) => {
  const email = await newCompany(page, { company: unique(page, "Kvittensföretaget"), admin: "Rut Rektor" });

  // En kollega som arbetar i appen.
  await page.goto("/settings");
  await page.getByText("+ Bjud in en användare").click();
  await page.getByLabel("Namn", { exact: true }).fill("Kim Kollega");
  await page.getByLabel("E-post", { exact: true }).fill(`kim-${email}`);
  await page.getByLabel("Roll", { exact: true }).selectOption("STAFF");
  await page.getByRole("button", { name: "Skapa inbjudan" }).click();
  const invite = await page.getByLabel("Länk till inbjudan").inputValue();

  await page.goto("/documents/new");
  await page.getByLabel("ID-nummer").fill("RUT-700");
  await page.getByLabel("Titel").fill("Rutin vid brand");
  await page.getByLabel("Signerad").fill("2026-06-01");
  await page.getByRole("button", { name: "Lägg in dokumentet" }).click();
  await expect(page.getByRole("heading", { name: "Rutin vid brand", level: 1 })).toBeVisible();
  const docUrl = new URL(page.url()).pathname;

  // Från början krävs ingen kvittens. Den ansvariga slår på det.
  const ack = page.getByRole("region", { name: "Kvittens" });
  await expect(ack).toContainText("Ska personalen kvittera att de har läst det här dokumentet?");
  await ack.getByRole("button", { name: "Personalen ska kvittera dokumentet" }).click();
  await expect(ack).toContainText("0 av 2 har kvitterat");
  await expect(ack).toContainText("Ingen har kvitterat än.");
  await expect(ack.getByRole("listitem")).toHaveText(["Kim Kollega", "Rut Rektor"]);

  // Kollegan loggar in, ser dokumentet bland det som ska göras och kvitterar.
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto(new URL(invite).pathname);
  await p2.getByLabel("Lösenord (minst 12 tecken)").fill("kollegans-losenord-3");
  await p2.getByLabel("Samma lösenord igen").fill("kollegans-losenord-3");
  await p2.getByRole("button", { name: "Spara och logga in" }).click();
  await expect(p2).toHaveURL(/\/overview$/);
  await p2.getByRole("link", { name: /Läs och kvittera: RUT-700 Rutin vid brand/ }).first().click();
  const ack2 = p2.getByRole("region", { name: "Kvittens" });
  // Personalen kan inte skriva in andra eller stänga av kravet.
  await expect(ack2.getByRole("button", { name: "Sluta kräva kvittens" })).toHaveCount(0);
  await ack2.getByRole("button", { name: "Jag har läst och förstått version 1" }).click();
  await expect(ack2).toContainText("Du kvitterade version 1 den");
  await expect(ack2).toContainText("1 av 2 har kvitterat");
  await p2.goto("/overview");
  await expect(p2.getByText(/Läs och kvittera/)).toHaveCount(0);
  await other.close();

  // Den ansvariga ser vem som har kvitterat, kvitterar själv och skriver in en vikarie utan inloggning.
  await page.goto(docUrl);
  await expect(ack).toContainText("1 av 2 har kvitterat");
  await ack.getByRole("button", { name: "Jag har läst och förstått version 1" }).click();
  await expect(ack).toContainText("2 av 2 har kvitterat");
  await expect(ack).toContainText("Alla som är inloggade har kvitterat.");
  await ack.getByText("+ Lägg till någon utan inloggning").click();
  await ack.getByLabel("Namn").fill("Vera Vikarie");
  await ack.getByRole("button", { name: "Lägg till kvittensen" }).click();
  await expect(ack.getByRole("listitem").filter({ hasText: "Vera Vikarie" })).toContainText("inskriven");
  // Samma namn en gång till tas inte emot.
  await ack.getByLabel("Namn").fill("vera vikarie");
  await ack.getByRole("button", { name: "Lägg till kvittensen" }).click();
  await expect(ack.getByRole("alert")).toBeVisible();
  // En inskriven kvittens kan tas bort, och står kvar i ändringsloggen.
  page.once("dialog", (d) => d.accept());
  await ack.getByRole("button", { name: "Ta bort Vera Vikarie" }).click();
  await expect(ack.getByRole("listitem").filter({ hasText: "Vera Vikarie" })).toHaveCount(0);

  await page.goto("/log");
  for (const line of ["Kim Kollega kvitterade RUT-700 v1", "Rut Rektor kvitterade RUT-700 v1", "Skrev in att Vera Vikarie har läst RUT-700 v1", "Tog bort kvittensen för Vera Vikarie på RUT-700 v1"])
    await expect(page.getByText(line, { exact: true }).first()).toBeVisible();
});
