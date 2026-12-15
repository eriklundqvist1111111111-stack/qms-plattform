import { expect, test, type Browser, type Page } from "@playwright/test";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Leveranser (docs/leveranser.md): mottagningskontrollen i appen och via platsens QR-kod utan inloggning,
// avvikelsen när något inte stämmer, och kopplingen till leverantören. Det första testet lägger upp ett eget
// kök, så att demon inte ändras.

/** Adressen i platsens QR-kod, läst från skylten. */
async function qrAddress(page: Page, place: string): Promise<string> {
  await page.goto("/settings/places");
  const row = page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("textbox", { name: `Byt namn: ${place}` }) });
  await row.getByRole("link", { name: "Skylt att skriva ut" }).click();
  await expect(page.getByRole("heading", { name: place, level: 2 })).toBeVisible();
  const url = (await page.getByRole("img", { name: /\/p\// }).getAttribute("aria-label"))!;
  return new URL(url).pathname;
}

/** En besökare utan inloggning, i en egen webbläsare med mobilens storlek. */
async function visitor(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  return ctx.newPage();
}

/** Svarar på en fråga i formuläret. */
async function answer(page: Page, question: string, value: "Ja" | "Nej") {
  await page.getByRole("group", { name: question }).getByText(value, { exact: true }).click();
}

test("leveranserna: mottagningskontrollen via QR-koden och i appen, avvikelsen om leverantören och platserna", async ({ page, browser }) => {
  const company = unique(page, "Leveransköket");
  await newCompany(page, { company, admin: "Lena Leverans", pack: "Kök" });
  const main = page.getByRole("main");
  // En leverantör i registret, och två platser: leveranserna kommer till varumottagningen.
  await page.goto("/suppliers");
  await page.locator("#new-supplier-name").fill("Grossisten AB");
  await page.getByRole("button", { name: "Lägg till leverantören" }).click();
  await expect(main.getByRole("link", { name: "Grossisten AB" })).toBeVisible();
  await page.goto("/settings/places");
  for (const name of ["Varumottagningen", "Matsalen"]) {
    await page.getByLabel("Platsens namn").fill(name);
    await page.getByRole("button", { name: "Lägg till platsen" }).click();
    await expect(main.getByRole("textbox", { name: `Byt namn: ${name}` })).toBeVisible();
  }
  const address = await qrAddress(page, "Varumottagningen");
  const code = address.split("/").pop()!;
  const dining = await qrAddress(page, "Matsalen");

  await nav(page).getByRole("link", { name: "Leveranser", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Leveranser", level: 1 })).toBeVisible();
  await expect(page.getByText("Ingen leverans är kontrollerad än.")).toBeVisible();
  await expect(page.getByText("Det som inte stämmer blir en avvikelse.")).toBeVisible();
  // Från början går det att ta emot leveranser på alla platser. Den ansvariga väljer varumottagningen.
  const places = page.getByRole("region", { name: "Var tas leveranser emot?" });
  await expect(places).toContainText("Leveranser går att ta emot via QR-koden på alla platser.");
  await places.locator("summary", { hasText: "Välj platser" }).click();
  await places.getByLabel("Varumottagningen").check();
  await places.getByRole("button", { name: "Spara platserna" }).click();
  await expect(places).toContainText("Leveranser tas emot via QR-koden på: Varumottagningen.");

  // Via platsens QR-kod, utan inloggning. I matsalen finns bara avvikelsen: koden går rakt dit.
  const phone = await visitor(browser);
  await phone.goto(dining);
  await expect(phone).toHaveURL(/\/r\/[^/]+$/);
  expect((await phone.goto(`/d/${dining.split("/").pop()}`))?.status()).toBe(404);
  await phone.goto(address);
  await phone.getByRole("link", { name: "Ta emot en leverans" }).click();
  await expect(phone).toHaveURL(new RegExp(`/d/${code}$`));
  const form = phone.getByRole("main");
  await expect(phone.getByRole("heading", { name: "Leverans till Varumottagningen", level: 1 })).toBeVisible();
  // Leverantören i registret föreslås, och sidan visar inga namn på personer.
  await expect(phone.locator("#delivery-suppliers option")).toHaveCount(1);
  await expect(phone.locator("#delivery-suppliers option")).toHaveAttribute("value", "Grossisten AB");
  await expect(form).not.toContainText("Lena Leverans");
  await expect(form).toContainText("Ska hålla −18 °C. Upp till −15 °C godtas en kort stund under transporten.");
  // Det som saknas sägs uppifrån och ner, och det som är skrivet står kvar.
  const save = phone.getByRole("button", { name: "Spara leveransen" });
  await save.click();
  await expect(form.getByRole("alert")).toHaveText("Skriv vem som levererade, minst två tecken.");
  await phone.getByLabel("Vem levererade?").fill("grossisten ab");
  await phone.getByLabel("Vad kom? (frivilligt)").fill("Kyckling och grädde");
  await phone.getByLabel("Kylvaror (°C)").fill("11");
  await expect(form.getByRole("alert").first()).toHaveText("Utanför gränsen (högst 8 °C). Det blir en anmärkning.");
  await save.click();
  await expect(form.getByRole("alert").last()).toHaveText("Svara ja eller nej på varje fråga.");
  await answer(phone, "Var förpackningarna hela och rena?", "Ja");
  await answer(phone, "Var datum och märkning i ordning?", "Ja");
  await save.click();
  await expect(form.getByRole("alert").last()).toHaveText("Välj vad du gjorde med leveransen.");
  await phone.getByRole("group", { name: "Vad gjorde du?" }).getByText("Skickade tillbaka en del").click();
  await save.click();
  await expect(form.getByRole("alert").last()).toHaveText("Skriv ditt namn, minst två tecken.");
  await expect(phone.getByLabel("Kylvaror (°C)")).toHaveValue("11");
  await phone.getByLabel("Ditt namn").fill("Kim Kock");
  await phone.getByLabel("Anteckning (frivilligt)").fill("Chauffören tog med sig kycklingen.");
  await save.click();
  await expect(form.getByRole("status")).toContainText("Tack! Leveransen är sparad.");
  await expect(form.getByRole("status")).toContainText("Det som inte stämde är anmält. Den ansvariga ser det i appen.");
  // Mobilen minns namnet till nästa gång, och formuläret är tomt.
  await phone.getByRole("button", { name: "Ta emot en till" }).click();
  await expect(phone.getByLabel("Ditt namn")).toHaveValue("Kim Kock");
  await expect(phone.getByLabel("Vem levererade?")).toHaveValue("");
  await expect(phone.getByLabel("Kylvaror (°C)")).toHaveValue("");

  // Utan täckning sparas leveransen i mobilen, och skickas av sig själv när nätet är tillbaka.
  await phone.context().setOffline(true);
  await phone.getByLabel("Vem levererade?").fill("Mejeriet");
  await phone.getByLabel("Frysvaror (°C)").fill("-18");
  await answer(phone, "Var förpackningarna hela och rena?", "Ja");
  await answer(phone, "Var datum och märkning i ordning?", "Ja");
  await phone.getByRole("group", { name: "Vad gjorde du?" }).getByText("Tog emot allt").click();
  await save.click();
  await expect(form.getByRole("status")).toContainText("Sparat i mobilen.");
  await phone.getByRole("button", { name: "Ta emot en till" }).click();
  await expect(phone.getByRole("note")).toHaveText("Leveranser som väntar i mobilen: 1. De skickas när det finns täckning.");
  await page.goto("/deliveries");
  await expect(page.getByText("Leveranser de senaste 30 dagarna: 1. Med anmärkning: 1.")).toBeVisible();
  await phone.context().setOffline(false);
  await expect(phone.getByRole("note")).toHaveCount(0);
  await phone.reload();
  await expect(phone.getByRole("note")).toHaveCount(0);

  // I appen: båda leveranserna, den ena med anmärkning och med vad den blev.
  await page.goto("/deliveries");
  await expect(page.getByText("Leveranser de senaste 30 dagarna: 2. Med anmärkning: 1.")).toBeVisible();
  const list = page.getByRole("region", { name: "De senaste 30 dagarna" });
  const row = (name: string) => list.getByRole("listitem").filter({ hasText: name });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(row("Mejeriet")).toContainText("Utan anmärkning");
  await expect(row("Mejeriet")).toContainText("Frysvaror −18 °C");
  await expect(row("Mejeriet")).toContainText("Togs emot av Kim Kock · Via QR-koden");
  // Namnet skrevs med små bokstäver, men står som i leverantörsregistret.
  await expect(row("Grossisten AB")).toContainText("Anmärkning");
  await expect(row("Grossisten AB")).toContainText("Kyckling och grädde · Kylvaror 11 °C");
  await expect(row("Grossisten AB")).toContainText("Kylvaror 11 °C (högst 8 °C). Skickade tillbaka en del.");
  // Anmärkningen blev en avvikelse, som gäller leverantören i registret.
  await row("Grossisten AB").getByRole("link", { name: "Blev: Ärende 1" }).click();
  await expect(page.getByRole("heading", { name: "Ärende 1", level: 1 })).toBeVisible();
  await expect(main).toContainText("Leverans från Grossisten AB: Kylvaror 11 °C (högst 8 °C). Skickade tillbaka en del. Det som kom: Kyckling och grädde. Chauffören tog med sig kycklingen.");
  await expect(main).toContainText("Grossisten AB");
  await expect(main).toContainText("Varumottagningen");

  // Leverantören: leveranserna räknas där, och en ny går att ta emot därifrån med namnet ifyllt.
  await page.goto("/suppliers");
  await expect(main.getByRole("listitem").filter({ hasText: "Grossisten AB" })).toContainText("Leveranser: 1 det senaste året. Med anmärkning: 1.");
  await main.getByRole("link", { name: "Grossisten AB" }).click();
  const linked = page.getByRole("region", { name: "Leveranser", exact: true });
  await expect(linked.getByRole("listitem")).toHaveCount(1);
  await expect(linked.getByRole("listitem")).toContainText("Anmärkning");
  await expect(linked.getByRole("listitem")).toContainText("Kylvaror 11 °C (högst 8 °C). Skickade tillbaka en del");
  await linked.getByRole("link", { name: "Ta emot en leverans" }).click();
  await expect(page.getByRole("heading", { name: "Ta emot en leverans", level: 1 })).toBeVisible();
  await expect(page.getByLabel("Vem levererade?")).toHaveValue("Grossisten AB");
  // I appen frågas inte namnet. Frysvaror på −15 °C godtas vid leveransen, men inte varmare.
  await expect(page.getByLabel("Ditt namn")).toHaveCount(0);
  await page.getByLabel("Frysvaror (°C)").fill("-14");
  await expect(main.getByRole("alert")).toHaveText("Utanför gränsen (högst −15 °C). Det blir en anmärkning.");
  await page.getByLabel("Frysvaror (°C)").fill("-15");
  await expect(main.getByRole("alert")).toHaveCount(0);
  await page.getByLabel("Kylvaror (°C)").fill("4,5");
  await page.getByRole("button", { name: "Spara leveransen" }).click();
  await expect(main.getByRole("alert")).toHaveText("Svara ja eller nej på varje fråga.");
  await answer(page, "Var förpackningarna hela och rena?", "Ja");
  await answer(page, "Var datum och märkning i ordning?", "Ja");
  await page.getByRole("group", { name: "Vad gjorde du?" }).getByText("Tog emot allt").click();
  await page.getByRole("button", { name: "Spara leveransen" }).click();
  await expect(main.getByRole("status")).toContainText("Allt var i ordning.");
  await main.getByRole("link", { name: "Till leveranserna" }).last().click();
  await expect(page.getByText("Leveranser de senaste 30 dagarna: 3. Med anmärkning: 1.")).toBeVisible();

  // Leveransen för sig: allt som kontrollerades, och vägen till leverantören.
  await row("Grossisten AB").filter({ hasText: "Utan anmärkning" }).getByRole("link", { name: "Grossisten AB" }).click();
  await expect(page.getByRole("heading", { name: "Leverans från Grossisten AB", level: 1 })).toBeVisible();
  const detailUrl = page.url();
  await expect(main).toContainText("Kylvaror 4,5 °C");
  await expect(main).toContainText("Gräns: Högst −15 °C");
  await expect(main.getByText("Inom gränsen", { exact: true })).toHaveCount(2);
  await expect(main.getByRole("link", { name: "Öppna leverantören" })).toBeVisible();

  // Guiden och kravlistan ser att leveranserna kontrolleras.
  await page.goto("/guide/egenkontroll");
  await expect(page.getByText("Appen ser att leveranserna kontrolleras när de kommer.")).toBeVisible();
  await page.goto("/compliance");
  await page.getByRole("region", { name: "Kravlistor" }).getByRole("listitem").filter({ hasText: "Egenkontroll för livsmedel" }).getByRole("link", { name: "Öppna listan" }).click();
  await expect(page.locator("#livsmedel-mottagning")).toContainText("Leveranser: Leveranser kontrollerade de senaste 30 dagarna: 3. Med anmärkning: 1.");

  // Utskriften, de äldsta först.
  await page.goto("/deliveries");
  await page.getByRole("link", { name: "Utskrift" }).click();
  const print = page.getByRole("article", { name: "Mottagna leveranser" });
  await expect(print).toContainText(new RegExp(`${company}, .+\\. De senaste 30 dagarna, utskrivet \\d{4}-\\d\\d-\\d\\d\\.`));
  await expect(print.locator("tbody tr")).toHaveCount(3);
  await expect(print.locator("tbody tr").first()).toContainText("Grossisten AB");
  await expect(print.locator("tbody tr").first()).toContainText("Anmärkning: Ärende 1");
  await expect(print.locator("tbody tr").first()).toContainText("Skickade tillbaka en del");

  // Den ansvariga tar bort en leverans som lagts in fel. Avvikelsen från den andra ligger kvar.
  await page.goto(detailUrl);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Ta bort leveransen" }).click();
  await expect(page).toHaveURL(/\/deliveries$/);
  await expect(page.getByText("Leveranser de senaste 30 dagarna: 2. Med anmärkning: 1.")).toBeVisible();
  await page.goto("/log");
  for (const text of ["Tog emot en leverans från Grossisten AB, med anmärkning", "Tog emot en leverans från Mejeriet", "Tog bort en leverans från Grossisten AB", "Valde att leveranser tas emot på Varumottagningen"]) await expect(page.getByText(text, { exact: true }).first()).toBeVisible();

  // En avstängd modul syns inte, och dess sidor finns inte, inte heller bakom QR-koden.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Leveranser" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Leveranser" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Leveranser", exact: true })).toHaveCount(0);
  for (const path of ["/deliveries", "/deliveries/new", "/deliveries/print", new URL(detailUrl).pathname]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  }
  expect((await phone.goto(`/d/${code}`))?.status()).toBe(404);
  expect((await phone.request.post("/api/delivery", { multipart: { code, supplier: "Mejeriet", name: "Kim Kock", clientId: "aaaaaaaa-0000-4000-8000-000000000000" } })).status()).toBe(404);
  await phone.goto(address);
  await expect(phone).toHaveURL(new RegExp(`/r/${code}$`));
  // Leverantörens sida visar inte leveranserna när modulen är av, men avvikelsen står kvar.
  await page.goto("/suppliers");
  await expect(main.getByRole("listitem").filter({ hasText: "Grossisten AB" })).not.toContainText("Leveranser:");
  // Slås modulen på igen ligger det som var sparat kvar.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Leveranser" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Leveranser" })).toBeVisible();
  await page.goto("/deliveries");
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await phone.context().close();
});

test("demon har leveranser till verkstaden, en med anmärkning, och rollerna styr vad som går att göra", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Leveranser", exact: true }).click();
  await expect(page.getByText("Leveranser de senaste 30 dagarna: 6. Med anmärkning: 1.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Var tas leveranser emot?" })).toContainText("Leveranser tas emot via QR-koden på: Lagret.");
  const list = page.getByRole("region", { name: "De senaste 30 dagarna" });
  await expect(list.getByRole("listitem")).toHaveCount(6);
  // Verkstadens kontroll har inga temperaturer: rätt vara, helt gods och rätt papper.
  const bad = list.getByRole("listitem").filter({ hasText: "Anmärkning" }).filter({ hasNotText: "Utan anmärkning" });
  await expect(bad).toHaveCount(1);
  await expect(bad).toContainText("Stålgrossisten Norr AB");
  await expect(bad).toContainText("Var det rätt vara och rätt antal? Nej. Skickade tillbaka en del.");
  await bad.getByRole("link", { name: /^Blev: Ärende \d+$/ }).click();
  await expect(page.getByRole("main")).toContainText("Fel mått på en levererad plåt, 2 mm för kort.");
  await page.goto("/deliveries/new");
  await expect(page.getByRole("group", { name: "Var godset helt och oskadat?" })).toBeVisible();
  await expect(page.getByLabel(/°C/)).toHaveCount(0);
  await expect(page.locator("#delivery-suppliers option")).toHaveCount(4);

  // Personalen tar emot leveranser, men väljer inte platser och tar inte bort något.
  await openDemo(page, "staff");
  await page.goto("/deliveries");
  await expect(page.getByRole("link", { name: "Ta emot en leverans" })).toBeVisible();
  await expect(page.locator("summary", { hasText: "Välj platser" })).toHaveCount(0);
  await list.getByRole("listitem").first().getByRole("link").first().click();
  await expect(page.getByRole("heading", { name: /^Leverans från / })).toBeVisible();
  const detailUrl = page.url();
  await expect(page.getByRole("button", { name: "Ta bort leveransen" })).toHaveCount(0);

  // Läsaren ser leveranserna men tar inte emot några.
  await openDemo(page, "reader");
  await page.goto("/deliveries");
  await expect(list.getByRole("listitem")).toHaveCount(6);
  await expect(page.getByRole("link", { name: "Ta emot en leverans" })).toHaveCount(0);
  await page.goto(detailUrl);
  await expect(page.getByRole("heading", { name: /^Leverans från / })).toBeVisible();
  await page.goto("/deliveries/new");
  await expect(page).toHaveURL(/\/overview$/);
});
