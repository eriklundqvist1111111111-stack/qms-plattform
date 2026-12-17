import { expect, test, type Browser, type Page } from "@playwright/test";
import { nav, newCompany, unique } from "./helpers";

// Rättningar efter testet den 17 december 2026: guidens åtgärder på rätt språk, menyn på mobilen, fel vid
// fältet, fält som är fulla, datum som redan har varit, och att ett företag inte kommer åt ett annats sidor.

test("guidens åtgärder visas på det språk som är valt, också när de skapades på ett annat", async ({ page }) => {
  await newCompany(page, { company: unique(page, "Språkföretaget"), admin: "Stina Språk" });
  // Guiden besvaras på engelska.
  await page.goto("/settings");
  await page.getByLabel("Språk i appen").selectOption({ label: "English" });
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  await page.goto("/guide/ansvar");
  const no = page.getByRole("group", { name: "Has it been decided who looks after the work environment from day to day?" }).getByRole("button", { name: "No", exact: true });
  await no.click();
  await expect(page.getByText("Becomes an action: Decide who looks after the work environment from day to day")).toBeVisible();
  // Svaret sparas i bakgrunden: vänta tills det står i guiden.
  await page.getByRole("link", { name: "To the guide" }).click();
  await expect(page.getByText("1 of ", { exact: false }).first()).toBeVisible();
  await page.goto("/plan");
  await expect(page.getByRole("main")).toContainText("Decide who looks after the work environment from day to day");
  // Tillbaka till svenska: åtgärden står på svenska på handlingsplanen och översikten.
  await page.goto("/settings");
  await page.getByLabel("Language in the app").selectOption({ label: "Svenska" });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Inställningar", level: 1 })).toBeVisible();
  await page.goto("/plan");
  await expect(page.getByRole("main")).toContainText("Bestäm vem som sköter arbetsmiljöarbetet i vardagen");
  await expect(page.getByRole("main")).toContainText("Arbetsgivaren har alltid ansvaret, men någon behöver hålla i arbetet.");
  await expect(page.getByRole("main")).not.toContainText("Decide who looks after");
  await page.goto("/overview");
  await expect(page.getByRole("main")).not.toContainText("Decide who looks after");
});

test("menyn: hopfälld bakom en knapp på smal skärm, och Dokument och Inställningar syns direkt på datorn", async ({ page }) => {
  await newCompany(page, { company: unique(page, "Menyföretaget"), admin: "Mona Meny" });
  // Smal skärm, utan testernas kaka som håller menyn utfälld.
  await page.context().addCookies([{ name: "qms_menu", value: "closed", url: page.url() }]);
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/overview");
  const menu = nav(page);
  const button = page.getByRole("button", { name: "Meny", exact: true });
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(menu).toBeHidden();
  // Sidans rubrik syns utan att rulla.
  const heading = await page.getByRole("heading", { level: 1 }).boundingBox();
  expect(heading!.y).toBeLessThan(500);
  await button.click();
  await expect(page.getByRole("button", { name: "Stäng", exact: true })).toHaveAttribute("aria-expanded", "true");
  await expect(menu.getByRole("link", { name: "Dokument" })).toBeVisible();
  // Ett val i menyn leder dit, och menyn fälls ihop igen.
  await menu.getByRole("link", { name: "Handlingsplan" }).click();
  await expect(page.getByRole("heading", { name: "Handlingsplan", level: 1 })).toBeVisible();
  await expect(menu).toBeHidden();
  await expect(button).toHaveAttribute("aria-expanded", "false");

  // På datorn: Dokument och Året står först bland modulerna, och Inställningar syns utan att rulla i menyn.
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/overview");
  await expect(button).toBeHidden();
  const labels = await menu.getByRole("link").allInnerTexts();
  const names = labels.map((l) => l.split("\n")[0]!.trim());
  expect(names.slice(0, 5)).toEqual(["Översikt", "Handlingsplan", "Kom igång", "Dokument", "Året"]);
  expect(names.at(-1)).toBe("Inställningar");
  await expect(menu.getByRole("link", { name: "Inställningar" })).toBeInViewport();
});

test("utrustning och handlingsplan: felet står vid fältet, ett fullt fält säger till, och ett datum som har varit stoppas", async ({ page }) => {
  await newCompany(page, { company: unique(page, "Fältföretaget"), admin: "Frida Fält" });
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Utrustning och kalibrering" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Utrustning och kalibrering" })).toBeVisible();
  await page.goto("/equipment");
  // Formuläret står öppet när inget är inlagt än.
  const name = page.locator("#new-equipment-name");
  // Fältet rymmer 120 tecken. Det som klistras in utöver det kommer inte med, och sidan säger det.
  await name.fill("T".repeat(200));
  await expect(name).toHaveValue("T".repeat(120));
  await expect(page.getByRole("status").filter({ hasText: "Fältet är fullt: det rymmer högst 120 tecken." })).toBeVisible();
  await name.fill("Testtruck");
  await expect(page.getByRole("status").filter({ hasText: "Fältet är fullt" })).toHaveCount(0);
  await page.getByRole("button", { name: "Lägg till utrustningen" }).click();
  await expect(page.getByRole("main")).toContainText("Testtruck");
  // Samma namn en gång till: felet står under namnfältet, som får fokus.
  if (!(await name.isVisible())) await page.getByText("+ Ny utrustning").click();
  await name.fill("Testtruck");
  await page.getByRole("button", { name: "Lägg till utrustningen" }).click();
  const error = page.locator("#new-equipment-name-error");
  await expect(error).toHaveText("Det finns redan en utrustning med det namnet och den märkningen.");
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  // Felet står bara på ett ställe.
  await expect(page.getByRole("main").locator("p[role=alert]")).toHaveCount(1);

  // Handlingsplanen: en ny åtgärd kan inte få ett datum långt bak i tiden. Några dagar bakåt går bra.
  await page.goto("/plan");
  await page.getByText("+ Lägg till en åtgärd").click();
  await page.locator("#new-title").fill("Byt lampa i förrådet");
  await page.locator("#new-due").fill("2020-01-01");
  await page.getByRole("button", { name: "Lägg till", exact: true }).click();
  // Webbläsaren stoppar redan i fältet.
  expect(await page.locator("#new-due").evaluate((el: HTMLInputElement) => el.validity.rangeUnderflow)).toBe(true);
  await page.locator("#new-due").fill("2031-05-02");
  await page.getByRole("button", { name: "Lägg till", exact: true }).click();
  const row = page.getByRole("main").getByRole("listitem").filter({ hasText: "Byt lampa i förrådet" });
  await expect(row).toContainText("2031");
  // Servern stoppar också, när datumet ändras till ett som har varit. Felet står vid datumfältet.
  await row.getByText("Ändra", { exact: true }).click();
  await row.getByLabel("Klar senast").fill("2020-01-01");
  await row.getByRole("button", { name: "Spara" }).click();
  await expect(row.locator("p[role=alert]")).toHaveText("Datumet ligger mer än en månad bakåt i tiden. Kontrollera året.");
  await expect(row.getByLabel("Klar senast")).toBeFocused();
});

/** Ett eget företag i en egen webbläsare, med modulerna som testet behöver påslagna. */
async function company(browser: Browser, name: string, admin: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await newCompany(page, { company: unique(page, name), admin });
  await page.goto("/settings/modules");
  for (const mod of ["Utrustning och kalibrering", "Ändringshantering"]) {
    await page.getByRole("switch", { name: `Slå på ${mod}` }).click();
    await expect(page.getByRole("switch", { name: `Stäng av ${mod}` })).toBeVisible();
  }
  return page;
}

test("ett företag kommer inte åt ett annat företags sidor, även med rätt adress", async ({ browser }) => {
  test.setTimeout(150_000);
  const a = await company(browser, "Företag A", "Anna Ägare");
  const b = await company(browser, "Företag B", "Bo Besökare");
  const made: string[] = [];
  const keep = async (heading: string) => {
    await expect(a.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
    made.push(new URL(a.url()).pathname);
  };

  // Företag A lägger in ett dokument, ett ärende, en utrustning och en ändring.
  await a.goto("/documents/new");
  await a.getByLabel("ID-nummer").fill("hem-001");
  await a.getByLabel("Titel").fill("Hemlig rutin");
  await a.getByRole("button", { name: "Lägg in dokumentet" }).click();
  await keep("Hemlig rutin");
  await a.goto("/reports/new");
  await a.getByLabel("Vad har hänt?").fill("Hemligt ärende hos företag A");
  await a.getByRole("button", { name: "Lägg in ärendet" }).click();
  await expect(a.getByRole("region", { name: "Rapporten" })).toContainText("Hemligt ärende hos företag A");
  made.push(new URL(a.url()).pathname);
  await a.goto("/equipment");
  await a.locator("#new-equipment-name").fill("Hemlig maskin");
  await a.getByRole("button", { name: "Lägg till utrustningen" }).click();
  await a.getByRole("link", { name: "Hemlig maskin" }).click();
  await keep("Hemlig maskin");
  await a.goto("/changes/new");
  await a.getByLabel("Vad gäller ändringen?").fill("Hemlig ändring");
  await a.getByLabel("Vad ska ändras?").fill("Det ska ingen annan se");
  await a.getByRole("button", { name: "Lägg in förslaget" }).click();
  await keep("Hemlig ändring");
  expect(made).toHaveLength(4);
  for (const path of made) expect(path).toMatch(/^\/(documents|reports|equipment|changes)\/[a-z0-9]{20,}$/);

  // Företag B har samma moduler på, och kommer in på sina egna sidor.
  for (const path of ["/documents", "/reports", "/equipment", "/changes"]) expect((await b.goto(path))?.status(), path).toBe(200);
  // Men adresserna till företag A:s sidor finns inte för B, och inget av innehållet syns.
  for (const path of made) {
    const res = await b.goto(path);
    expect(res?.status(), path).toBe(404);
    await expect(b.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
    await expect(b.locator("body")).not.toContainText("Hemlig");
  }
  // Företag A ser dem fortfarande, så adresserna var rätt.
  for (const path of made) expect((await a.goto(path))?.status(), path).toBe(200);
  // Utan inloggning leder de till inloggningen.
  const anon = await (await browser.newContext()).newPage();
  for (const path of made) {
    await anon.goto(path);
    await expect(anon).toHaveURL(/\/login/);
  }
  await a.context().close();
  await b.context().close();
  await anon.context().close();
});
