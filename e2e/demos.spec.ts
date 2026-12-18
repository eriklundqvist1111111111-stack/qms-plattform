import { expect, test } from "@playwright/test";
import { demoLink, nav, openDemo, OWNER_KEY } from "./helpers";

// Demoföretagen (docs/demo.md): ett per branschpaket. Samma personliga länk öppnar alla tre, och den som är
// inne byter mellan dem med raden högst upp. Testet ändrar ingenting i demoföretagen.

test("tre demoföretag: verkstaden, köket och förskolan, med samma länk", async ({ page }) => {
  await openDemo(page);
  const main = page.getByRole("main");
  const banner = page.getByText("Det här är en demo med påhittade uppgifter.");
  await expect(banner).toContainText("Se en annan demo: Kök · Förskola");
  await expect(page.getByText("Lindqvist Mekaniska").first()).toBeVisible();

  // Köket: egenkontrollen med loggar, leveranser och allergenlistan.
  await banner.getByRole("link", { name: "Kök" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByText("Bistro Hamnen").first()).toBeVisible();
  await expect(banner).toContainText("Se en annan demo: Verkstad · Förskola");
  await expect(page.getByRole("region", { name: "Gör det här först" })).toContainText("Byt tätningslisten på kyl 2");
  const menu = nav(page);
  for (const name of [/^Loggar/, /^Leveranser/, /^Allergener/, /^Leverantörer/]) await expect(menu.getByRole("link", { name })).toBeVisible();
  await expect(menu.getByRole("link", { name: /^Utflykter/ })).toHaveCount(0);
  await menu.getByRole("link", { name: /^Loggar/ }).click();
  await expect(main).toContainText("Kyl 2, kött och fisk");
  await menu.getByRole("link", { name: /^Allergener/ }).click();
  await expect(main).toContainText("Stekt torskrygg med äggsås och potatis");
  await menu.getByRole("link", { name: /^Leveranser/ }).click();
  await expect(main).toContainText("Hamnens Fisk");
  await menu.getByRole("link", { name: /^Kontroller/ }).click();
  await expect(main).toContainText("Öppna köket");
  await menu.getByRole("link", { name: /^Dokument/ }).click();
  await expect(main).toContainText("Egenkontrollprogram");

  // Förskolan: rapporternas sorter, kränkande behandling och utflykter. Inga namn på barn.
  await banner.getByRole("link", { name: "Förskola" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByText("Förskolan Solrosen").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Gör det här först" })).toContainText("Laga grinden mot gatan");
  await expect(menu.getByRole("link", { name: /^Loggar/ })).toHaveCount(0);
  // Händelsen som ska anmälas till huvudmannen syns som en siffra i menyn för den ansvariga.
  await expect(menu.getByRole("link", { name: /^Kränkningar/ })).toContainText("1 att ta hand om");
  await menu.getByRole("link", { name: /^Avvikelser/ }).click();
  await expect(main).toContainText("Barnolycka");
  await expect(main).toContainText("Barn B klämde fingret");
  await menu.getByRole("link", { name: /^Utflykter/ }).click();
  await expect(main).toContainText("Storskogen");
  await expect(main).toContainText("10 av 11 inräknade");
  await menu.getByRole("link", { name: /^Kränkningar/ }).click();
  await expect(main).toContainText(/Planen fastställdes/);
  await menu.getByRole("link", { name: /^Kompetens/ }).click();
  await expect(page.getByRole("region", { name: "Introduktion via QR-kod" })).toContainText("Kim Vikarie");
  await page.goto("/guide");
  await expect(main).toContainText("Barnens trygghet");

  // Tillbaka till verkstaden, som är som förut.
  await banner.getByRole("link", { name: "Verkstad" }).click();
  await expect(page.getByText("Lindqvist Mekaniska").first()).toBeVisible();
  await expect(menu.getByRole("link", { name: /^Utrustning/ })).toBeVisible();
});

test("länken öppnar en demo direkt med ?pack, och rollen följer med när man byter", async ({ page }) => {
  await page.goto(`${demoLink()}?pack=preschool`);
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByText("Förskolan Solrosen").first()).toBeVisible();
  // Ett okänt val ger verkstaden.
  await page.goto(`${demoLink()}?pack=hittepa`);
  await expect(page.getByText("Lindqvist Mekaniska").first()).toBeVisible();
  // Som läsare i köket: läsaren är läsare också i förskolan.
  await page.goto(`${demoLink("reader")}&pack=kitchen`);
  await expect(page.getByText("Bistro Hamnen").first()).toBeVisible();
  await expect(page.getByText("Du har läsbehörighet")).toBeVisible();
  await page.getByText("Det här är en demo med påhittade uppgifter.").getByRole("link", { name: "Förskola" }).click();
  await expect(page.getByText("Förskolan Solrosen").first()).toBeVisible();
  await expect(page.getByText("Du har läsbehörighet")).toBeVisible();
  // Utan inloggning leder bytet till inloggningen.
  await page.context().clearCookies();
  await page.goto("/demo/switch?pack=kitchen");
  await expect(page).toHaveURL(/\/login$/);
});

test("ägaren öppnar demoföretagen direkt från ägarsidan, och ingen annan kan", async ({ page, browser }) => {
  // Utan ägarsidans nyckel finns vägen inte.
  const stranger = await browser.newContext();
  const p2 = await stranger.newPage();
  expect((await p2.request.get("/owner/demo?pack=kitchen", { maxRedirects: 0 })).status()).toBe(404);
  await p2.goto("/overview");
  await expect(p2).toHaveURL(/\/login$/);
  await stranger.close();

  await page.goto("/owner?tab=demo");
  await page.getByLabel("Nyckel").fill(OWNER_KEY);
  await page.getByRole("button", { name: "Öppna", exact: true }).click();
  const demos = page.getByRole("region", { name: "Demoföretagen" });
  await expect(demos.getByRole("listitem")).toHaveCount(3);
  await demos.getByRole("link", { name: "Öppna Bistro Hamnen" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByText("Bistro Hamnen").first()).toBeVisible();
  await expect(page.getByText("Det här är en demo med påhittade uppgifter.")).toBeVisible();
  // Ägarsidan är kvar, och en annan roll går också att öppna.
  await page.goto("/owner?tab=demo");
  await demos.getByRole("listitem").filter({ hasText: "Förskolan Solrosen" }).getByRole("link", { name: "Läsare" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByText("Förskolan Solrosen").first()).toBeVisible();
  await expect(page.getByText("Du har läsbehörighet")).toBeVisible();
  await page.goto("/owner?tab=demo");
  await page.getByRole("button", { name: "Lås sidan" }).click();
});
