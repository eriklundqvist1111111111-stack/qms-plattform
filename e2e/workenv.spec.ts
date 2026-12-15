import { expect, test } from "@playwright/test";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Arbetsmiljömodulen (docs/arbetsmiljo.md). Det första testet lägger upp ett eget företag, så att demons
// handlingsplan inte ändras (andra tester räknar åtgärderna där).

test("arbetsmiljön: policyn, skyddsombudet, uppgiftsfördelningen och den årliga uppföljningen", async ({ page, browser }) => {
  const company = unique(page, "Arbetsmiljöföretaget");
  const email = await newCompany(page, { company, admin: "Vera Vd" });
  await nav(page).getByRole("link", { name: "Arbetsmiljö", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Arbetsmiljö", level: 1 })).toBeVisible();
  const card = (name: string) => page.getByRole("region", { name, exact: true });
  await expect(card("Arbetsmiljöpolicyn")).toContainText("Policyn är inte påbörjad.");
  await expect(card("Arbetsmiljöpolicyn")).toContainText("Inte gjort");
  await expect(card("Uppgiftsfördelningen")).toContainText("Ingen uppgiftsfördelning än.");
  await expect(card("Den årliga uppföljningen")).toContainText("Ingen uppföljning är gjord än.");
  await expect(card("Skyddsombudet")).toContainText("Inte ifyllt än.");

  // Skyddsombudet: ett regionalt behöver ett namn.
  const rep = card("Skyddsombudet");
  await rep.getByText("Ändra", { exact: true }).click();
  await rep.getByLabel("Vi vänder oss till ett regionalt skyddsombud").check();
  await rep.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(rep.getByRole("alert")).toHaveText("Skriv skyddsombudets namn.");
  await rep.getByLabel("Namn").fill("Kim Ek");
  await rep.getByLabel("Telefon eller e-post (frivilligt)").fill("IF Metall, 010-123 45 67");
  await rep.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(rep).toContainText("Regionalt skyddsombud: Kim Ek · IF Metall, 010-123 45 67");
  await expect(rep).toContainText("På plats");

  // Policyn: varje del har ett förslag på text. Den går att fastställa först när alla delar är klara.
  await card("Arbetsmiljöpolicyn").getByRole("link", { name: "Öppna" }).click();
  await expect(page.getByRole("heading", { name: "Arbetsmiljöpolicyn", level: 1 })).toBeVisible();
  const parts = page.getByTestId("policy-part");
  await expect(parts).toHaveCount(5);
  await expect(page.getByText("Alla delar måste vara klara först.")).toBeVisible();
  const first = parts.first();
  await expect(first.getByRole("textbox")).toHaveValue(/Vi vill att alla som arbetar hos oss ska må bra/);
  await first.getByRole("textbox").fill("Vi vill att alla ska komma hem hela efter jobbet.");
  await first.getByLabel("Delen är klar").check();
  await first.getByRole("button", { name: "Spara delen" }).click();
  await expect(first.getByRole("status")).toHaveText("Sparat.");
  await expect(first.getByText("Klar", { exact: true })).toBeVisible();
  for (let i = 1; i < 5; i++) {
    await parts.nth(i).getByLabel("Delen är klar").check();
    await parts.nth(i).getByRole("button", { name: "Spara delen" }).click();
    await expect(parts.nth(i).getByRole("status")).toHaveText("Sparat.");
  }
  await page.getByRole("button", { name: "Fastställ policyn" }).click();
  await expect(page.getByText(/Fastställd .* av Vera Vd\. Ska ses över senast/)).toBeVisible();
  await expect(page.getByText("Policyn är fastställd. Den ansvariga öppnar den igen för att ändra.")).toBeVisible();
  // Fastställd: texten går att läsa men inte ändra, och utskriften är policyn.
  await expect(parts.first().getByRole("textbox")).toHaveCount(0);
  await expect(parts.first()).toContainText("Vi vill att alla ska komma hem hela efter jobbet.");
  await page.getByRole("link", { name: "Skriv ut" }).click();
  await expect(page.getByRole("heading", { name: "Arbetsmiljöpolicy", level: 2 })).toBeVisible();
  await expect(page.getByRole("article")).toContainText(`${company}. Fastställd`);
  await expect(page.getByRole("article")).toContainText("Kränkande särbehandling, trakasserier och hot");

  // En kollega bjuds in, för att få uppgifter.
  await page.goto("/settings");
  await page.getByText("+ Bjud in en användare").click();
  await page.getByLabel("Namn", { exact: true }).fill("Sam Svets");
  await page.getByLabel("E-post", { exact: true }).fill(`sam-${email}`);
  await page.getByRole("button", { name: "Skapa inbjudan" }).click();
  const invite = await page.getByLabel("Länk till inbjudan").inputValue();

  // Uppgiftsfördelningen: bekräftelsen krävs, och personen i appen ska kvittera själv.
  await page.goto("/workenv/tasks");
  await expect(page.getByText("Ingen fördelning gäller just nu.")).toBeVisible();
  await page.getByText("+ Ny fördelning").click();
  await page.getByLabel("Vem får uppgifterna?").selectOption({ label: "Sam Svets" });
  await page.locator("#as-role").fill("Verkstadschef");
  await expect(page.getByLabel("Vem fördelar uppgifterna?")).toHaveValue("Vera Vd");
  await page.getByLabel("Skyddsronder och andra kontroller").check();
  await page.getByLabel("Introduktionen av nyanställda och inhyrda").check();
  await page.getByLabel("Andra uppgifter (frivilligt)").fill("Beställa skyddsskor");
  await page.getByRole("button", { name: "Spara fördelningen" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Bekräfta att personen har det som behövs för uppgifterna.");
  await page.getByLabel("Personen har de befogenheter").check();
  await page.getByRole("button", { name: "Spara fördelningen" }).click();
  const active = page.getByRole("region", { name: "Gäller nu" });
  const sam = active.getByRole("listitem").filter({ hasText: "Sam Svets" }).first();
  await expect(sam).toContainText("Verkstadschef · Hela verksamheten");
  await expect(sam).toContainText("Fördelat av Vera Vd.");
  await expect(sam).toContainText("Skyddsronder och andra kontroller");
  await expect(sam).toContainText("Beställa skyddsskor");
  await expect(sam).toContainText("Väntar på kvittens");
  // Den ansvariga kan inte kvittera åt någon annan.
  await expect(page.getByRole("button", { name: "Jag har tagit emot uppgifterna" })).toHaveCount(0);
  await page.goto("/overview");
  await expect(page.getByRole("region", { name: "Gör det här först" })).toContainText("Sam Svets har inte kvitterat uppgiftsfördelningen");

  // Någon utanför appen: fördelningen skrivs ut och skrivs under på papper.
  await page.goto("/workenv/tasks");
  await page.getByText("+ Ny fördelning").click();
  await page.getByLabel("Namn", { exact: true }).fill("Kim Konsult");
  await page.locator("#as-role").fill("Konsult");
  await page.getByLabel("Var gäller de?").fill("Lagret");
  await page.getByLabel("Brandskyddet: kontroller, övningar och utbildning").check();
  await page.getByLabel("Personen har de befogenheter").check();
  await page.getByRole("button", { name: "Spara fördelningen" }).click();
  const kim = active.getByRole("listitem").filter({ hasText: "Kim Konsult" }).first();
  await expect(kim).toContainText("Skrivs under på papper");
  await kim.getByRole("link", { name: "Skriv ut för underskrift" }).click();
  await expect(page.getByRole("heading", { name: "Fördelning av arbetsmiljöuppgifter", level: 2 })).toBeVisible();
  const sheet = page.getByRole("article");
  await expect(sheet).toContainText("Kim Konsult, Konsult");
  await expect(sheet).toContainText("Lagret, från");
  await expect(sheet).toContainText("kan lämna tillbaka dem skriftligt");
  await expect(sheet).toContainText("Den som tar emot: ort, datum och underskrift");

  // Kollegan loggar in, ser uppgiften på översikten och kvitterar.
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto(new URL(invite).pathname);
  await p2.getByLabel("Lösenord (minst 12 tecken)").fill("kollegans-losenord-3");
  await p2.getByLabel("Samma lösenord igen").fill("kollegans-losenord-3");
  await p2.getByRole("button", { name: "Spara och logga in" }).click();
  await expect(p2).toHaveURL(/\/overview$/);
  await p2.getByRole("link", { name: /Kvittera dina arbetsmiljöuppgifter/ }).click();
  await expect(p2).toHaveURL(/\/workenv\/tasks$/);
  // Personalen ser fördelningarna men kan inte lägga till eller avsluta.
  await expect(p2.getByText("+ Ny fördelning")).toHaveCount(0);
  await expect(p2.getByRole("button", { name: "Gäller inte längre" })).toHaveCount(0);
  await p2.getByRole("button", { name: "Jag har tagit emot uppgifterna" }).click();
  await expect(p2.getByRole("region", { name: "Gäller nu" }).getByRole("listitem").filter({ hasText: "Sam Svets" }).first()).toContainText(/Kvitterad/);
  await expect(p2.getByRole("button", { name: "Jag har tagit emot uppgifterna" })).toHaveCount(0);
  await p2.goto("/workenv/review/new");
  await expect(p2).toHaveURL(/\/overview$/);
  await other.close();

  // Konsultens uppdrag tar slut: fördelningen avslutas, men raden finns kvar.
  await page.goto("/workenv/tasks");
  await expect(sam).toContainText(/Kvitterad/);
  page.once("dialog", (d) => d.accept());
  await kim.getByRole("button", { name: "Gäller inte längre" }).click();
  await expect(page.getByRole("region", { name: "Gäller inte längre" })).toContainText("Kim Konsult");
  await expect(active.getByRole("listitem").filter({ hasText: "Kim Konsult" })).toHaveCount(0);

  // Den årliga uppföljningen: alla punkter ska ha ett svar, och en brist blir en åtgärd.
  await page.goto("/workenv/review");
  await expect(page.getByText("Inga uppföljningar än.")).toBeVisible();
  await page.getByRole("link", { name: "Gör årets uppföljning" }).click();
  const points = page.getByTestId("review-point");
  await expect(points).toHaveCount(13);
  await page.getByRole("button", { name: "Spara uppföljningen" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Svara på alla punkter. 13 är kvar.");
  for (let i = 0; i < 13; i++) await points.nth(i).getByRole("button", { name: i === 9 ? "Brist" : i === 12 ? "Gäller inte" : "OK", exact: true }).click();
  await points.nth(9).getByLabel("Vad är bristen? (frivilligt)").fill("Sjukfrånvaron är inte uppföljd.");
  await page.getByLabel("Anteckning (frivilligt)").fill("Med skyddsombudet.");
  await page.getByRole("button", { name: "Spara uppföljningen" }).click();
  await expect(page).toHaveURL(/\/workenv\/review\/[a-z0-9]+$/);
  await expect(page.getByRole("heading", { name: "Årlig uppföljning", level: 1 })).toBeVisible();
  await expect(page.getByText("11 OK, 1 brister, 1 gäller inte")).toBeVisible();
  const issue = page.getByRole("row").filter({ hasText: "Sjukfrånvaro, arbetsbelastning och stress är uppföljda" });
  await expect(issue).toContainText("Sjukfrånvaron är inte uppföljd.");
  await expect(issue).toContainText("Brist");
  await issue.getByRole("link", { name: "Blev en åtgärd: Följ upp sjukfrånvaron och arbetsbelastningen" }).click();
  await expect(page).toHaveURL(/\/plan#a-/);
  const action = page.getByRole("listitem").filter({ hasText: "Följ upp sjukfrånvaron och arbetsbelastningen" });
  await expect(action).toContainText("Sjukfrånvaron är inte uppföljd.");
  await expect(action).toContainText("Vera Vd");
  await expect(action.getByRole("link", { name: "Arbetsmiljö" })).toBeVisible();

  // Allt är på plats: översikten över arbetsmiljön, guiden och Året.
  await page.goto("/workenv");
  for (const name of ["Arbetsmiljöpolicyn", "Uppgiftsfördelningen", "Den årliga uppföljningen", "Skyddsombudet"]) await expect(card(name)).toContainText("På plats");
  await expect(card("Uppgiftsfördelningen")).toContainText("En gäller.");
  await page.goto("/guide/arbetsmiljo");
  await expect(page.getByText("Appen ser att policyn är fastställd.")).toBeVisible();
  await expect(page.getByText("Appen ser att uppföljningen är gjord det senaste året.")).toBeVisible();
  await page.goto("/guide/ansvar");
  await expect(page.getByText("Appen ser att det finns en uppgiftsfördelning.")).toBeVisible();
  await expect(page.getByText("Appen ser att skyddsombudet är ifyllt.")).toBeVisible();
  await page.goto("/year");
  await expect(page.getByRole("main")).toContainText("Se över arbetsmiljöpolicyn");
  await expect(page.getByRole("main")).toContainText("Årlig uppföljning av arbetsmiljöarbetet");

  // Policyn öppnas för ändring: den räknas inte som fastställd förrän den fastställs igen.
  await page.goto("/workenv/policy");
  await page.getByRole("button", { name: "Öppna policyn för ändring" }).click();
  await expect(parts.first().getByRole("textbox")).toHaveValue("Vi vill att alla ska komma hem hela efter jobbet.");
  await page.goto("/workenv");
  await expect(card("Arbetsmiljöpolicyn")).toContainText("5 av 5 delar är klara.");
  await expect(card("Arbetsmiljöpolicyn")).toContainText("Påbörjad");

  // Allt står i ändringsloggen.
  await page.goto("/log");
  for (const text of ["Öppnade arbetsmiljöpolicyn för ändring", "Gjorde den årliga uppföljningen", "Avslutade fördelningen av arbetsmiljöuppgifter till Kim Konsult", "Sam Svets kvitterade sina arbetsmiljöuppgifter", "Fördelade arbetsmiljöuppgifter till Sam Svets", "Fastställde arbetsmiljöpolicyn"]) {
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
  }

  // En avstängd modul syns inte, och dess sidor finns inte. Det som är sparat ligger kvar.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Arbetsmiljö" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Arbetsmiljö" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Arbetsmiljö", exact: true })).toHaveCount(0);
  for (const path of ["/workenv", "/workenv/policy", "/workenv/tasks", "/workenv/review"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  }
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Arbetsmiljö" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Arbetsmiljö" })).toBeVisible();
  await page.goto("/workenv");
  await expect(card("Skyddsombudet")).toContainText("Regionalt skyddsombud: Kim Ek");
});

test("demon har arbetsmiljön på plats, och rollerna styr vad som går att göra", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Arbetsmiljö", exact: true }).click();
  const card = (name: string) => page.getByRole("region", { name, exact: true });
  for (const name of ["Arbetsmiljöpolicyn", "Uppgiftsfördelningen", "Den årliga uppföljningen", "Skyddsombudet"]) await expect(card(name)).toContainText("På plats");
  await expect(card("Arbetsmiljöpolicyn")).toContainText("av Anna Ek.");
  await expect(card("Skyddsombudet")).toContainText("Eget skyddsombud: Lena Holm");
  await expect(card("Skyddsombudet")).toContainText("I appen har Lena Holm rollen Skyddsombud.");
  // Inget är försenat i demon: ingen siffra i menyn.
  await expect(nav(page).getByRole("link", { name: "Arbetsmiljö", exact: true })).toHaveText("Arbetsmiljö");
  await page.goto("/workenv/tasks");
  await expect(page.getByRole("region", { name: "Gäller nu" }).getByRole("listitem").filter({ hasText: "Johan Berg" }).first()).toContainText(/Kvitterad/);
  await page.goto("/workenv/review");
  await page.getByRole("region", { name: "Gjorda uppföljningar" }).getByRole("link").first().click();
  await expect(page.getByText("13 OK, 0 brister, 0 gäller inte")).toBeVisible();

  // Läsaren ser allt men kan inte ändra något.
  await openDemo(page, "reader");
  await page.goto("/workenv");
  await expect(card("Skyddsombudet").getByText("Ändra", { exact: true })).toHaveCount(0);
  await page.goto("/workenv/policy");
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Öppna policyn för ändring" })).toHaveCount(0);
  await page.goto("/workenv/review");
  await expect(page.getByRole("link", { name: "Gör årets uppföljning" })).toHaveCount(0);

  // En fördelning som inte finns ger sidan Sidan finns inte.
  await page.goto("/workenv/tasks/finns-inte/print");
  await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
});
