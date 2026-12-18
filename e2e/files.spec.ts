import { expect, test } from "@playwright/test";
import { newCompany, OWNER_KEY, openDemo, unique } from "./helpers";

// Uppladdning av filer till dokument (docs/dokument.md): ett val per företag, avstängt från början. I testerna
// ligger filerna i en mapp på datorn, inte i den riktiga fillagringen. Testet lägger upp ett eget företag.

const PDF = Buffer.from("%PDF-1.4\n% En påhittad rutin till testet\n", "utf8");

test("filer till dokument: slå på uppladdning, ladda upp, ladda ner och ta bort", async ({ page, browser }) => {
  await newCompany(page, { company: unique(page, "Filföretaget"), admin: "Rut Rektor" });
  const main = page.getByRole("main");

  // Ett dokument i registret. Från början går det inte att ladda upp något.
  await page.goto("/documents/new");
  await page.getByLabel("ID-nummer").fill("RUT-900");
  await page.getByLabel("Titel").fill("Rutin för hämtning");
  await page.getByLabel("Var filen finns").fill("Pärmen på kontoret");
  await page.getByLabel("Signerad").fill("2026-06-01");
  await page.getByRole("button", { name: "Lägg in dokumentet" }).click();
  await expect(page.getByRole("heading", { name: "Rutin för hämtning", level: 1 })).toBeVisible();
  const docUrl = page.url();
  await expect(page.getByRole("region", { name: "Filen" })).toHaveCount(0);

  // Den ansvariga slår på uppladdning, under dokumentens inställningar.
  await page.goto("/documents/settings");
  const upload = page.getByRole("region", { name: "Uppladdning av filer" });
  await expect(upload).toContainText("Avstängd");
  await expect(upload).toContainText("Filerna lagras privat inom EU");
  await upload.getByRole("button", { name: "Slå på uppladdning av filer" }).click();
  await expect(upload).toContainText("Påslagen");

  // En sorts fil som inte tas emot stoppas direkt. En PDF laddas upp och hör till versionen.
  await page.goto(docUrl);
  const file = page.getByRole("region", { name: "Filen" });
  await expect(file).toContainText("Ingen fil är uppladdad till den här versionen.");
  await file.getByLabel("Välj en fil att ladda upp").setInputFiles({ name: "skript.html", mimeType: "text/html", buffer: Buffer.from("<p>hej</p>") });
  await file.getByRole("button", { name: "Ladda upp", exact: true }).click();
  await expect(file.getByRole("alert")).toContainText("Den sortens fil tas inte emot.");
  await file.getByLabel("Välj en fil att ladda upp").setInputFiles({ name: "Rutin för hämtning (2).pdf", mimeType: "application/pdf", buffer: PDF });
  await file.getByRole("button", { name: "Ladda upp", exact: true }).click();
  await expect(file).toContainText("Rutin-för-hämtning-2.pdf, 1 kB. Uppladdad av Rut Rektor");
  await expect(page.getByRole("region", { name: "Versioner" }).getByRole("link", { name: "Rutin-för-hämtning-2.pdf" })).toBeVisible();

  // Filen laddas ner genom appen, som en bilaga, och bara av den som är inloggad.
  const href = (await file.getByRole("link", { name: "Ladda ner filen" }).getAttribute("href"))!;
  const got = await page.request.get(href);
  expect(got.status()).toBe(200);
  expect(got.headers()["content-type"]).toBe("application/pdf");
  expect(got.headers()["content-disposition"]).toContain("attachment");
  expect((await got.body()).equals(PDF)).toBe(true);
  const stranger = await browser.newContext();
  const outside = await stranger.request.get(href, { maxRedirects: 0 });
  expect(outside.status()).not.toBe(200);
  await stranger.close();
  expect((await page.request.get("/documents/file/finns-inte")).status()).toBe(404);

  // Ändringsloggen säger vad som laddades upp.
  await page.goto("/log");
  await expect(page.getByText("Laddade upp filen Rutin-för-hämtning-2.pdf till RUT-900 v1", { exact: true }).first()).toBeVisible();

  // Stängs uppladdningen av ligger filen kvar och går att ladda ner. Tas den bort går det att ladda upp igen.
  await page.goto("/documents/settings");
  await upload.getByRole("button", { name: "Stäng av" }).click();
  await expect(upload).toContainText("Avstängd");
  await page.goto(docUrl);
  await expect(file.getByRole("link", { name: "Ladda ner filen" })).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await file.getByRole("button", { name: "Ta bort filen" }).click();
  await expect(page.getByRole("region", { name: "Filen" })).toHaveCount(0);
  expect((await page.request.get(href)).status()).toBe(404);
  await expect(main).not.toContainText("Rutin-för-hämtning-2.pdf");

  // Filen är inte borttagen ur lagret: den är märkt som raderad i registret (docs/fillagring.md).
  await page.goto("/log");
  await expect(page.getByText("Sparade filen Rutin-för-hämtning-2.pdf i fillagringen", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Märkte filen Rutin-för-hämtning-2.pdf som raderad", { exact: true }).first()).toBeVisible();

  // Ägarsidan visar lagret och registret, och filkontrollen går att köra.
  await page.goto("/owner?tab=ops");
  const files = page.getByRole("region", { name: "Filerna" });
  const key = page.getByLabel("Nyckel");
  // Sidan kan vara låst eller öppen, beroende på vad som har körts före: vänta på det ena eller det andra.
  await expect(key.or(files).first()).toBeVisible();
  if (await key.isVisible()) {
    await key.fill(OWNER_KEY);
    await page.getByRole("button", { name: "Öppna", exact: true }).click();
  }
  await expect(files).toContainText("Lager: en mapp på datorn (lokalt och i testerna).");
  await expect(files).toContainText("Kopior till ett andra lager är inte uppsatta än.");
  await expect(files).toContainText("Raderade filer tas inte bort ur lagret härifrån.");
  await files.getByRole("button", { name: "Kontrollera filerna" }).click();
  await expect(files).toContainText("Kontrollerade:");
});

test("i demon går det inte att slå på uppladdning av filer", async ({ page }) => {
  await openDemo(page);
  await page.goto("/documents/settings");
  const upload = page.getByRole("region", { name: "Uppladdning av filer" });
  await upload.getByRole("button", { name: "Slå på uppladdning av filer" }).click();
  await expect(upload.getByRole("alert")).toHaveText("I demon går det inte att ladda upp filer.");
  await expect(upload).toContainText("Avstängd");
});
