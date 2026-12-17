import { expect, test } from "@playwright/test";
import { demoLink, newCompany, openDemo, unique } from "./helpers";

// Dokument med nivån Utökad (docs/dokument.md): fyra ögon. En ny version är ett utkast, den som skrev lämnar
// det till granskning med sitt lösenord, och en annan ansvarig godkänner med sitt. Först då gäller versionen.

const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });

test("utökade dokument: utkast, granskning, tillbaka, och godkänt av en annan ansvarig", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const email = await newCompany(page, { company: unique(page, "Labbet"), admin: "Rut Rektor" });

  // Med Enkel läggs dokumentet in som förut, med en version som gäller direkt.
  await page.goto("/documents/new");
  await page.getByLabel("ID-nummer").fill("rut-001");
  await page.getByLabel("Titel").fill("Hämtning av prover");
  await page.getByRole("button", { name: "Lägg in dokumentet" }).click();
  await expect(page.getByRole("heading", { name: "Hämtning av prover", level: 1 })).toBeVisible();
  const doc = page.url();
  await expect(page.getByText("+ Registrera en ny version")).toBeVisible();

  // Nivån väljs på modulens kort.
  await page.goto("/settings/modules");
  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Dokument och rutiner" }) });
  await expect(card).toContainText("Fyra ögon: en ny version börjar som ett utkast");
  const level = card.getByRole("radiogroup", { name: "Nivå: Dokument och rutiner" });
  await level.getByRole("radio", { name: "Utökad" }).click();
  await expect(level.getByRole("radio", { name: "Utökad" })).toBeChecked();

  // Nu görs en ny version som ett utkast. Den gällande versionen står kvar.
  await page.goto(doc);
  await expect(page.getByText("+ Registrera en ny version")).toHaveCount(0);
  await page.getByText("+ Ny version (utkast)").click();
  await expect(page.locator("#draft-new-version")).toHaveValue("2");
  await page.locator("#draft-new-reason").fill("Ny leverantör av kärl");
  await page.locator("#draft-new-changes").fill("Avsnitt 3");
  await page.getByRole("button", { name: "Spara utkastet" }).click();
  const pending = page.getByRole("region", { name: "Ny version på väg" });
  await expect(pending).toContainText("Utkast");
  await expect(pending).toContainText("Ny leverantör av kärl");
  await expect(pending).toContainText("Skriven av Rut Rektor");
  const current = page.getByRole("region", { name: "Gällande version" });
  await expect(current).toContainText("1");
  await expect(page.getByText("+ Ny version (utkast)")).toHaveCount(0);
  // Registret visar den gällande versionen, och utkastet bland det som väntar.
  await page.goto("/documents");
  await expect(page.getByRole("region", { name: "Väntar på godkännande" })).toContainText("RUT-001 Hämtning av prover, version 2");
  await expect(page.getByRole("region", { name: "Väntar på godkännande" })).toContainText("Utkast");
  await expect(page.getByRole("row").filter({ hasText: "Hämtning av prover" })).toContainText("RUT-001 · version 1");

  // Den som skrev ändrar utkastet, och lämnar det till granskning med sitt lösenord.
  await page.goto(doc);
  await pending.getByText("Ändra utkastet").click();
  await page.locator("#draft-edit-changes").fill("Avsnitt 3 och 4");
  await pending.getByRole("button", { name: "Spara ändringarna" }).click();
  await expect(pending.locator("dl")).toContainText("Avsnitt 3 och 4");
  await pending.getByLabel("Ditt lösenord").fill("fel-losenord-123");
  await pending.getByRole("button", { name: "Skriv under och lämna till granskning" }).click();
  await expect(pending.locator("p[role=alert]")).toHaveText("Lösenordet stämmer inte.");
  await expect(pending).toContainText("Det finns ingen annan ansvarig som kan godkänna.");
  await pending.getByLabel("Ditt lösenord").fill("testets-losenord-1");
  await pending.getByRole("button", { name: "Skriv under och lämna till granskning" }).click();
  await expect(pending).toContainText("På granskning");
  await expect(pending).toContainText(`Lämnad till granskning ${today()}`);
  // Den som skrev kan inte godkänna själv, och utkastet går inte längre att ändra.
  await expect(pending).toContainText("Du skrev den här versionen, och kan därför inte godkänna den själv.");
  await expect(pending.getByRole("button", { name: "Skriv under och godkänn" })).toHaveCount(0);
  await expect(pending.getByText("Ändra utkastet")).toHaveCount(0);
  await expect(current).toContainText("1");

  // En ansvarig till bjuds in.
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
  // Granskningen står bland det som ska göras först.
  const todo2 = p2.getByRole("region", { name: "Gör det här först" });
  await expect(todo2).toContainText("Godkänn RUT-001 version 2");
  await todo2.getByRole("link", { name: /Godkänn RUT-001 version 2/ }).click();
  const pending2 = p2.getByRole("region", { name: "Ny version på väg" });
  await expect(pending2).toContainText("Avsnitt 3 och 4");

  // Granskaren skickar tillbaka, med en rad om vad som behöver ändras.
  await pending2.getByText("Skicka tillbaka", { exact: true }).click();
  await pending2.getByLabel("Vad behöver ändras?").fill("Avsnitt 4 saknar ansvarig");
  await pending2.getByRole("button", { name: "Skicka tillbaka till den som skrev" }).click();
  await expect(pending2).toContainText("Skickades tillbaka: Avsnitt 4 saknar ansvarig");
  await expect(pending2).toContainText("Utkast");
  await expect(pending2.getByRole("button", { name: "Skriv under och godkänn" })).toHaveCount(0);

  // Den som skrev ser det på översikten, och lämnar in igen.
  await page.goto("/overview");
  await expect(page.getByRole("region", { name: "Gör det här först" })).toContainText("RUT-001 version 2 skickades tillbaka");
  await page.goto(doc);
  await expect(pending).toContainText("Skickades tillbaka: Avsnitt 4 saknar ansvarig");
  await pending.getByLabel("Ditt lösenord").fill("testets-losenord-1");
  await pending.getByRole("button", { name: "Skriv under och lämna till granskning" }).click();
  await expect(pending).toContainText("På granskning");

  // Den andra ansvariga godkänner med sitt lösenord. Då byts den gällande versionen.
  await p2.reload();
  await pending2.getByLabel("Ditt lösenord").fill("omars-losenord-22");
  await pending2.getByRole("button", { name: "Skriv under och godkänn" }).click();
  await expect(pending2).toHaveCount(0);
  const current2 = p2.getByRole("region", { name: "Gällande version" });
  await expect(current2).toContainText(`Skriven av Rut Rektor, ${today()}`);
  await expect(current2).toContainText(`Godkänd av Omar Said, ${today()}`);
  await expect(current2.locator("p").first()).toHaveText("2");
  const history = p2.getByRole("region", { name: "Versioner" });
  await expect(history.getByRole("row").filter({ hasText: "Ersatt" })).toHaveCount(1);
  await expect(p2.getByText("+ Ny version (utkast)")).toBeVisible();
  // Ändringsloggen visar stegen.
  await p2.goto("/log");
  await expect(p2.getByRole("main")).toContainText("Godkände version 2 av RUT-001");
  await expect(p2.getByRole("main")).toContainText("Omar Said skrev under RUT-001 v2 som den som godkände");

  // Ett nytt dokument börjar också som ett utkast, och syns inte i registret förrän det är godkänt.
  await p2.goto("/documents/new");
  await expect(p2.getByLabel("Signerad")).toHaveCount(0);
  await expect(p2.getByRole("main")).toContainText("blir dokumentets första version ett utkast");
  await p2.getByLabel("ID-nummer").fill("pol-001");
  await p2.getByLabel("Titel").fill("Kvalitetspolicy");
  await p2.getByRole("button", { name: "Lägg in dokumentet" }).click();
  await expect(p2.getByRole("heading", { name: "Kvalitetspolicy", level: 1 })).toBeVisible();
  await expect(pending2).toContainText("Nytt dokument");
  await expect(p2.getByRole("region", { name: "Gällande version" })).toHaveCount(0);
  await p2.goto("/documents");
  await expect(p2.getByRole("region", { name: "Väntar på godkännande" })).toContainText("POL-001 Kvalitetspolicy, version 1");
  await expect(p2.getByRole("row").filter({ hasText: "Kvalitetspolicy" })).toHaveCount(0);
  // Utkastet tas bort, och det väntar inget längre.
  await p2.getByRole("link", { name: /POL-001 Kvalitetspolicy/ }).click();
  p2.once("dialog", (d) => d.accept());
  await pending2.getByRole("button", { name: "Ta bort utkastet" }).click();
  await expect(pending2).toHaveCount(0);
  await p2.goto("/documents");
  await expect(p2.getByRole("region", { name: "Väntar på godkännande" })).toHaveCount(0);
  await other.close();
});

test("utökade dokument i demon: underskriften går utan ett riktigt lösenord", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await openDemo(page);
  await page.goto("/settings/modules");
  const level = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Dokument och rutiner" }) }).getByRole("radiogroup", { name: "Nivå: Dokument och rutiner" });
  await level.getByRole("radio", { name: "Utökad" }).click();
  await expect(level.getByRole("radio", { name: "Utökad" })).toBeChecked();
  const other = await browser.newContext();
  try {
    // Personalen skriver ett utkast och lämnar in det. I demon finns inga lösenord att kunna.
    const p2 = await other.newPage();
    await p2.goto(demoLink("staff"));
    await expect(p2).toHaveURL(/\/overview$/);
    await p2.goto("/documents");
    await p2.getByRole("link", { name: "Arbetsmiljöpolicy" }).click();
    await p2.getByText("+ Ny version (utkast)").click();
    await p2.locator("#draft-new-reason").fill("Ny lag");
    await p2.getByRole("button", { name: "Spara utkastet" }).click();
    const pending = p2.getByRole("region", { name: "Ny version på väg" });
    await expect(pending).toContainText("I demon finns inga lösenord");
    await pending.getByLabel("Ditt lösenord").fill("vad som helst");
    await pending.getByRole("button", { name: "Skriv under och lämna till granskning" }).click();
    await expect(pending).toContainText("På granskning");
    // Personalen får inte godkänna. Den ansvariga får det.
    await expect(pending).toContainText("Du skrev den här versionen");
    const doc = p2.url();
    await page.goto(new URL(doc).pathname);
    await expect(page.getByRole("region", { name: "Ny version på väg" }).getByRole("button", { name: "Skriv under och godkänn" })).toBeVisible();
    // Städar: utkastet tas bort, så att demon är som förut.
    p2.once("dialog", (d) => d.accept());
    await pending.getByRole("button", { name: "Ta bort utkastet" }).click();
    await expect(pending).toHaveCount(0);
    await expect(p2.getByRole("region", { name: "Gällande version" })).toContainText("2");
  } finally {
    await other.close();
    await page.goto("/settings/modules");
    await level.getByRole("radio", { name: "Enkel" }).click();
    await expect(level.getByRole("radio", { name: "Enkel" })).toBeChecked();
  }
});
