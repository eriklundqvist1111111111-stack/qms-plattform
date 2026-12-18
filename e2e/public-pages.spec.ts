import { expect, test, type Page } from "@playwright/test";
import { nav, newCompany, OWNER_KEY, unique } from "./helpers";

// Inför riktiga kunder (docs/kunder.md): sidorna Integritet och Villkor, leverantörens uppgifter på ägarsidan,
// hjälpsidan i appen, och Glömt lösenord? på inloggningssidan.

async function openOwner(page: Page) {
  await page.goto("/owner?tab=settings");
  // Sidan kan redan vara öppen, om ett tidigare steg avbröts.
  const region = page.getByRole("region", { name: "Uppgifter om leverantören" });
  await expect(page.getByLabel("Nyckel").or(region)).toBeVisible();
  if (!(await region.isVisible())) {
    await page.getByLabel("Nyckel").fill(OWNER_KEY);
    await page.getByRole("button", { name: "Öppna", exact: true }).click();
  }
  await expect(page.getByRole("region", { name: "Uppgifter om leverantören" })).toBeVisible();
  return page.getByRole("region", { name: "Uppgifter om leverantören" });
}

test("integritet och villkor: öppna för alla, utkast tills ägaren fastställer, och med leverantörens uppgifter", async ({ page }) => {
  // Utan inloggning, från inloggningssidan.
  await page.goto("/login");
  await page.getByRole("link", { name: "Integritet" }).click();
  await expect(page.getByRole("heading", { name: "Integritet", level: 1 })).toBeVisible();
  await expect(page.getByRole("note")).toHaveText("Utkast. Texten är inte fastställd än, och gäller inte som avtal.");
  await expect(page.getByRole("region", { name: "Var uppgifterna finns" })).toContainText("Frankfurt");
  await expect(page.getByRole("region", { name: "Var uppgifterna finns" })).toContainText("Leverantören anlitar de här underleverantörerna");
  await expect(page.getByRole("region", { name: "Kakor" })).toContainText("Inga kakor för reklam eller statistik.");
  await expect(page.getByRole("region", { name: "Vem som tillhandahåller tjänsten" })).toContainText("Uppgifterna om leverantören är inte ifyllda än.");
  await page.getByRole("main").getByRole("link", { name: "Villkor" }).click();
  await expect(page.getByRole("heading", { name: "Villkor", level: 1 })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("Utkast.");
  await expect(page.getByRole("region", { name: "Företagets uppgifter" })).toContainText("Det företaget lägger in tillhör företaget.");
  // Startsidan länkar dit också.
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Integritet" })).toBeVisible();

  // Ägaren fyller i uppgifterna. Sidorna kan inte fastställas utan namn och e-post.
  const provider = await openOwner(page);
  try {
    await provider.getByLabel("Villkoren och integritetssidan är fastställda").check();
    await provider.getByRole("button", { name: "Spara uppgifterna" }).click();
    await expect(provider.locator("p[role=alert]")).toHaveText("Fyll i leverantörens namn och e-post till supporten innan sidorna fastställs.");
    await provider.getByLabel("Leverantörens namn").fill("Provbolaget AB");
    await provider.getByLabel("Organisationsnummer").fill("556000-0000");
    await provider.getByLabel("E-post till supporten").fill("support@provbolaget.invalid");
    await provider.getByRole("button", { name: "Spara uppgifterna" }).click();
    await expect(provider.getByRole("status")).toHaveText("Sparat.");
    await page.getByRole("button", { name: "Lås sidan" }).click();

    await page.goto("/privacy");
    await expect(page.getByRole("note")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Var uppgifterna finns" })).toContainText("Provbolaget AB anlitar de här underleverantörerna");
    const who = page.getByRole("region", { name: "Vem som tillhandahåller tjänsten" });
    await expect(who).toContainText("Provbolaget AB");
    await expect(who).toContainText("Organisationsnummer: 556000-0000");
    await expect(who.getByRole("link", { name: "support@provbolaget.invalid" })).toHaveAttribute("href", "mailto:support@provbolaget.invalid");

    // Hjälpsidan i appen: svaren gäller det företaget har, och kontakten är leverantörens.
    await newCompany(page, { company: unique(page, "Hjälpföretaget"), admin: "Hedvig Hjälp" });
    await nav(page).getByRole("link", { name: "Hjälp" }).click();
    await expect(page.getByRole("heading", { name: "Hjälp", level: 1 })).toBeVisible();
    const questions = page.getByRole("region", { name: "Vanliga frågor" });
    await expect(questions.getByText("Hur bjuder jag in en kollega?")).toBeVisible();
    await expect(questions.getByText("Var ligger själva dokumenten?")).toBeVisible();
    // Avvikelser är på: då finns frågan om QR-koder. Stängs delen av försvinner frågan.
    await expect(questions.getByText("Hur rapporterar personalen via QR-kod?")).toBeVisible();
    await page.goto("/settings/modules");
    await page.getByRole("switch", { name: "Stäng av Avvikelser och rapporter" }).click();
    await expect(page.getByRole("switch", { name: "Slå på Avvikelser och rapporter" })).toBeVisible();
    await page.goto("/help");
    await expect(questions.getByText("Hur rapporterar personalen via QR-kod?")).toHaveCount(0);
    await expect(questions.getByText("Var ligger själva dokumenten?")).toBeVisible();
    await questions.getByText("Jag vill byta lösenord, eller har glömt det").click();
    await expect(questions).toContainText("välj Glömt lösenord? på inloggningssidan");
    const contact = page.getByRole("region", { name: "Kontakt" });
    await expect(contact).toContainText("Provbolaget AB");
    await expect(contact.getByRole("link", { name: "support@provbolaget.invalid" })).toBeVisible();
    await page.getByRole("region", { name: "Mer att läsa" }).getByRole("link", { name: "Villkor" }).click();
    await expect(page.getByRole("heading", { name: "Villkor", level: 1 })).toBeVisible();
    await page.goto("/settings");
    await page.getByRole("main").getByRole("button", { name: "Logga ut" }).click();
  } finally {
    // Städar: uppgifterna är gemensamma för alla tester.
    const again = await openOwner(page);
    await again.getByLabel("Villkoren och integritetssidan är fastställda").uncheck();
    for (const label of ["Leverantörens namn", "Organisationsnummer", "E-post till supporten"]) await again.getByLabel(label).fill("");
    await again.getByRole("button", { name: "Spara uppgifterna" }).click();
    await expect(again.getByRole("status")).toHaveText("Sparat.");
    await page.getByRole("button", { name: "Lås sidan" }).click();
  }
});

test("glömt lösenord: sidan finns från inloggningen, och säger till när e-post inte är igång", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Glömt lösenord?" }).click();
  await expect(page.getByRole("heading", { name: "Glömt lösenord?", level: 1 })).toBeVisible();
  await page.getByLabel("E-post").fill("vem-som-helst@test.invalid");
  await page.getByRole("button", { name: "Skicka länken" }).click();
  // I testerna är e-post inte kopplad: då sägs det rakt ut, utan att något avslöjas om adressen.
  await expect(page.getByRole("status")).toHaveText("Det går inte att få en länk med e-post just nu. Be den som är ansvarig för systemet hos er att skapa en länk åt dig, under Inställningar.");
  await page.getByRole("link", { name: "Tillbaka till inloggningen" }).click();
  await expect(page).toHaveURL(/\/login$/);
  // Den som är inloggad har hjälpen, och utan inloggning leder den till inloggningen.
  await page.goto("/help");
  await expect(page).toHaveURL(/\/login/);
});
