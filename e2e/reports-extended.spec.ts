import { expect, test } from "@playwright/test";
import { newCompany, unique } from "./helpers";

// Avvikelser med nivån Utökad (docs/avvikelser.md): ärendet klassas med typ av händelse och allvarlighet innan
// det utreds, får en dag då det ska vara klart, och kan avfärdas. Nivån väljs under Inställningar → Moduler.

// Dagen i svensk tid, som appen räknar: annars faller testet den första timmen efter midnatt.
const iso = (days: number) => new Date(Date.now() + days * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });

test("utökade avvikelser: välj nivån, klassa, ändra klassningen, avfärda, och tillbaka till Enkel", async ({ page }) => {
  test.setTimeout(90_000);
  await newCompany(page, { company: unique(page, "Flygföretaget"), admin: "Rut Rektor" });

  // Nivån väljs på modulens kort, och är Enkel från början.
  await page.goto("/settings/modules");
  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Avvikelser och rapporter" }) });
  await expect(card.getByRole("switch", { name: "Stäng av Avvikelser och rapporter" })).toBeVisible();
  const level = card.getByRole("radiogroup", { name: "Nivå: Avvikelser och rapporter" });
  await expect(level.getByRole("radio", { name: "Enkel" })).toBeChecked();
  await expect(card).toContainText("Varje ärende klassas med typ av händelse och allvarlighet");

  const report = async (text: string) => {
    await page.goto("/reports/new");
    await page.getByLabel("Vad har hänt?").fill(text);
    await page.getByRole("button", { name: "Lägg in ärendet" }).click();
    await expect(page.getByRole("region", { name: "Rapporten" })).toContainText(text);
    return page.url();
  };

  // Med Enkel är allt som förut: ta hand om, utan klassning.
  await report("Olja på golvet vid porten");
  await expect(page.getByRole("region", { name: "Ta hand om ärendet" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Klassa ärendet" })).toHaveCount(0);

  await page.goto("/settings/modules");
  await level.getByRole("radio", { name: "Utökad" }).click();
  await expect(level.getByRole("radio", { name: "Utökad" })).toBeChecked();

  // Ett nytt ärende ska klassas, och går inte att ta hand om eller lämna till kontroll innan dess.
  const first = await report("En stege välte nära en kollega");
  const state = page.getByRole("region", { name: "Läget" });
  await expect(state).toContainText("Inte klassat");
  await expect(page.getByRole("region", { name: "Ta hand om ärendet" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Lämna till kontroll" })).toHaveCount(0);
  const classify = page.getByRole("region", { name: "Klassa ärendet" });
  await expect(classify).toContainText("Låg 30 dagar, Medel 14, Hög 7 och Kritisk 1 dag.");
  await classify.getByLabel("Typ av händelse").selectOption({ label: "Tillbud" });
  await classify.getByLabel("Allvarlighet").selectOption({ label: "Hög" });
  await classify.getByRole("button", { name: "Klassa ärendet" }).click();
  await expect(state).toContainText("Pågår");
  await expect(state).toContainText("Tillbud · Hög");
  await expect(state).toContainText(`Klart senast: ${iso(7)}`);
  await expect(state).toContainText("Rut Rektor");
  await expect(page.getByRole("region", { name: "Rapporten" })).toContainText("Typ av händelse");
  await expect(page.getByRole("region", { name: "Utred och åtgärda" })).toBeVisible();

  // Klassningen går att ändra. Dagen räknas från den första klassningen.
  await page.getByText("Ändra klassningen").click();
  const again = page.getByRole("region", { name: "Klassning och avfärdande" });
  await again.getByLabel("Typ av händelse").selectOption({ label: "Allvarligt tillbud" });
  await again.getByLabel("Allvarlighet").selectOption({ label: "Kritisk" });
  await again.getByRole("button", { name: "Spara klassningen" }).click();
  await expect(state).toContainText("Allvarligt tillbud · Kritisk");
  await expect(state).toContainText(`Klart senast: ${iso(1)}`);

  // Listan visar klassningen.
  await page.goto("/reports");
  const row = page.getByRole("row").filter({ hasText: "En stege välte nära en kollega" });
  await expect(row).toContainText("Allvarligt tillbud · Kritisk");
  await expect(page.getByRole("row").filter({ hasText: "Olja på golvet vid porten" })).toContainText("Inte klassat");

  // Avfärda något som inte var en avvikelse: en orsak krävs, och ärendet stängs utan åtgärd.
  await report("Testar bara QR-koden");
  await page.getByText("Avfärda ärendet").click();
  const dismiss = page.getByRole("region", { name: "Klassning och avfärdande" });
  await dismiss.getByRole("button", { name: "Avfärda" }).click();
  await expect(dismiss.getByLabel("Varför avfärdas det?")).toBeFocused();
  await dismiss.getByLabel("Varför avfärdas det?").fill("Skickad av misstag");
  await dismiss.getByRole("button", { name: "Avfärda" }).click();
  await expect(state).toContainText("Avfärdat");
  await expect(state).toContainText("Skickad av misstag");
  await expect(page.getByRole("region", { name: "Klassa ärendet" })).toHaveCount(0);
  // Öppnas det igen är det inte längre avfärdat, och ska klassas.
  await page.getByRole("button", { name: "Öppna ärendet igen" }).click();
  await expect(state).toContainText("Pågår");
  await expect(state).not.toContainText("Avfärdat");
  await expect(page.getByRole("region", { name: "Klassa ärendet" })).toBeVisible();

  // Ändringsloggen säger vad som hände, med ord i stället för koder.
  await page.goto("/log");
  const main = page.getByRole("main");
  await expect(main.getByText(/^Klassade ärende \d+$/).first()).toBeVisible();
  await expect(main.getByText(/^Avfärdade ärende \d+$/).first()).toBeVisible();
  await expect(main).toContainText("Avvikelser och rapporter: Utökad");

  // Tillbaka till Enkel: klassningen står kvar på ärendet, men inget nytt behöver klassas.
  await page.goto("/settings/modules");
  await level.getByRole("radio", { name: "Enkel" }).click();
  await expect(level.getByRole("radio", { name: "Enkel" })).toBeChecked();
  await page.goto(first);
  await expect(state).toContainText("Allvarligt tillbud · Kritisk");
  await expect(page.getByText("Ändra klassningen")).toHaveCount(0);
  await report("Trasig lampa i trappan");
  await expect(page.getByRole("region", { name: "Ta hand om ärendet" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Klassa ärendet" })).toHaveCount(0);
});

test("utökade avvikelser: utred med Varför?, lämna till uppföljning, och följ upp", async ({ page }) => {
  test.setTimeout(90_000);
  await newCompany(page, { company: unique(page, "Utredningsföretaget"), admin: "Rut Rektor" });
  await page.goto("/settings/modules");
  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Avvikelser och rapporter" }) });
  await card.getByRole("radio", { name: "Utökad" }).click();
  await expect(card.getByRole("radio", { name: "Utökad" })).toBeChecked();

  // Dagarna till uppföljningen går att ställa in, med nivån Utökad.
  await page.goto("/reports/settings");
  await page.getByLabel("Dagar till uppföljningen").fill("0");
  await page.getByRole("button", { name: "Spara" }).click();
  await page.getByLabel("Dagar till uppföljningen").fill("3");
  await page.getByRole("button", { name: "Spara" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Sparat" })).toBeVisible();

  await page.goto("/reports/new");
  await page.getByLabel("Vad har hänt?").fill("En pall rasade i lagret");
  await page.getByRole("button", { name: "Lägg in ärendet" }).click();
  const classify = page.getByRole("region", { name: "Klassa ärendet" });
  await classify.getByLabel("Typ av händelse").selectOption({ label: "Tillbud" });
  await classify.getByLabel("Allvarlighet").selectOption({ label: "Medel" });
  await classify.getByRole("button", { name: "Klassa ärendet" }).click();
  const state = page.getByRole("region", { name: "Läget" });
  await expect(state).toContainText("Pågår");

  // Utredningen: Varför? en gång i taget. Det första svaret, sortens orsak och åtgärden krävs.
  const work = page.getByRole("region", { name: "Utred och åtgärda" });
  await work.getByRole("button", { name: "Lämna till uppföljning" }).click();
  await expect(work.getByLabel("Varför hände det?")).toBeFocused();
  await work.getByLabel("Varför hände det?").fill("Pallen stod snett i stället");
  await work.getByRole("button", { name: "Fråga Varför? en gång till" }).click();
  await work.getByLabel("Varför? (2)").fill("Den ställdes in för fort");
  await work.getByRole("button", { name: "Fråga Varför? en gång till" }).click();
  await work.getByLabel("Varför? (3)").fill("Det finns ingen rutin för hur pallar ställs in");
  await work.getByLabel("Vad var det för sorts orsak?").selectOption({ label: "Rutin eller instruktion" });
  await work.getByLabel("Vad gjordes?").fill("En rutin är skriven och genomgången med lagret.");
  await work.getByRole("button", { name: "Lämna till uppföljning" }).click();
  await expect(state).toContainText("Väntar på uppföljning");
  const day = iso(3);
  await expect(page.getByRole("region", { name: "Rapporten" })).toContainText(day);

  // Utredningen står på ärendet, med grundorsaken sist.
  const inv = page.getByRole("region", { name: "Utredningen" });
  await expect(inv).toContainText("Rutin eller instruktion");
  await expect(inv.getByRole("listitem")).toHaveCount(3);
  await expect(inv.getByRole("listitem").last()).toContainText("Grundorsak");
  await expect(inv.getByRole("listitem").last()).toContainText("Det finns ingen rutin för hur pallar ställs in");

  // Uppföljningen: Nej kräver en rad om vad som inte blev bra, och skickar ärendet tillbaka till utredning.
  const follow = page.getByRole("region", { name: "Följ upp" });
  await expect(follow).toContainText(`Uppföljningen är planerad till ${day}.`);
  await follow.getByRole("radio", { name: "Nej, utred igen" }).check();
  await follow.getByRole("button", { name: "Spara uppföljningen" }).click();
  await expect(follow.getByLabel("Vad blev inte bra?")).toBeFocused();
  await follow.getByLabel("Vad blev inte bra?").fill("En pall stod snett igen efter en vecka");
  await follow.getByRole("button", { name: "Spara uppföljningen" }).click();
  await expect(state).toContainText("Pågår");
  await expect(inv).toContainText("åtgärden inte fungerade (1 gånger): En pall stod snett igen efter en vecka");

  // Utredningen görs om från det som redan står där, och ärendet lämnas till uppföljning igen.
  await expect(work.getByLabel("Varför? (3)")).toHaveValue("Det finns ingen rutin för hur pallar ställs in");
  await work.getByRole("button", { name: "Fråga Varför? en gång till" }).click();
  await work.getByLabel("Varför? (4)").fill("Rutinen följdes inte upp av arbetsledaren");
  await work.getByLabel("Vad var det för sorts orsak?").selectOption({ label: "Organisation, bemanning eller tid" });
  await work.getByRole("button", { name: "Lämna till uppföljning" }).click();
  await expect(state).toContainText("Väntar på uppföljning");
  await expect(inv.getByRole("listitem")).toHaveCount(4);

  // Ja stänger ärendet.
  await follow.getByRole("radio", { name: "Ja, stäng ärendet" }).check();
  await follow.getByLabel("Vad såg ni vid uppföljningen?").fill("Alla pallar står rakt.");
  await follow.getByRole("button", { name: "Spara uppföljningen" }).click();
  await expect(state).toContainText("Klar");
  await expect(page.getByRole("region", { name: "Åtgärdat" })).toContainText("Alla pallar står rakt.");
  await expect(page.getByRole("region", { name: "Åtgärdat" })).toContainText("Rutinen följdes inte upp av arbetsledaren");

  await page.goto("/log");
  const main = page.getByRole("main");
  await expect(main.getByText(/^Följde upp ärende \d+: åtgärden fungerade inte$/).first()).toBeVisible();
  await expect(main.getByText(/^Stängde ärende \d+$/).first()).toBeVisible();
});

test("utökade avvikelser: koppla till en risk, och se liknande och återkommande ärenden", async ({ page }) => {
  test.setTimeout(120_000);
  await newCompany(page, { company: unique(page, "Riskkopplingen"), admin: "Rut Rektor" });
  await page.goto("/settings/modules");
  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Avvikelser och rapporter" }) });
  await card.getByRole("radio", { name: "Utökad" }).click();
  await expect(card.getByRole("radio", { name: "Utökad" })).toBeChecked();

  // En risk i riskregistret.
  await page.goto("/risks");
  const own = page.getByRole("region", { name: "Egna risker" });
  await own.getByText("+ Lägg till en egen risk").click();
  await own.getByLabel("Vad är risken?").fill("Fallrisk vid arbete på stege");
  await own.getByRole("button", { name: "Möjligt", exact: true }).click();
  await own.getByRole("button", { name: "Allvarligt", exact: true }).click();
  await own.getByRole("button", { name: "Lägg till risken" }).click();
  await expect(own.getByRole("listitem").filter({ hasText: "Fallrisk vid arbete på stege" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Kopplat till riskerna" })).toHaveCount(0);

  const state = page.getByRole("region", { name: "Läget" });
  const register = page.getByRole("region", { name: "Riskregistret" });
  const similar = page.getByRole("region", { name: "Liknande ärenden" });
  /** Lägger in ett ärende, klassar det som tillbud och kopplar det till risken. */
  const reportOnLadder = async (text: string) => {
    await page.goto("/reports/new");
    await page.getByLabel("Vad har hänt?").fill(text);
    await page.getByRole("button", { name: "Lägg in ärendet" }).click();
    const classify = page.getByRole("region", { name: "Klassa ärendet" });
    await classify.getByLabel("Typ av händelse").selectOption({ label: "Tillbud" });
    await classify.getByLabel("Allvarlighet").selectOption({ label: "Medel" });
    await classify.getByRole("button", { name: "Klassa ärendet" }).click();
    await expect(state).toContainText("Tillbud · Medel");
    await register.getByLabel("Risk").selectOption({ label: "Fallrisk vid arbete på stege" });
    await register.getByRole("button", { name: "Spara kopplingen" }).click();
    await expect(register).toContainText("Behöver risken bedömas om?");
  };

  // Det första ärendet: kopplingen visas, med frågan om risken ska bedömas om. Inga liknande ärenden än.
  await reportOnLadder("Stegen gled på det hala golvet");
  await expect(register.getByRole("link", { name: "Öppna riskbedömningen" })).toHaveAttribute("href", "/risks");
  await expect(page.getByRole("region", { name: "Rapporten" })).toContainText("Fallrisk vid arbete på stege");
  await expect(similar).toContainText("Inga liknande ärenden det senaste året.");
  await expect(state).not.toContainText("Återkommande");

  // Det andra liknar det första, men två är inte återkommande.
  await reportOnLadder("En kollega tappade balansen på stegen");
  await expect(similar.getByRole("listitem")).toHaveCount(1);
  await expect(similar).toContainText("Stegen gled på det hala golvet");
  await expect(state).not.toContainText("Återkommande");

  // Det tredje på 90 dagar: återkommande.
  await reportOnLadder("Stegen stod på ojämnt underlag");
  await expect(similar.getByRole("listitem")).toHaveCount(2);
  await expect(state).toContainText("Återkommande");
  await expect(similar).toContainText("Det här har hänt 3 gånger på 90 dagar.");

  // Kopplingen går att ta bort: då liknar ärendet de andra bara om något annat är lika.
  await register.getByText("Byt eller ta bort kopplingen").click();
  await register.getByLabel("Risk").selectOption({ label: "Ingen risk" });
  await register.getByRole("button", { name: "Spara kopplingen" }).click();
  await expect(register).not.toContainText("Behöver risken bedömas om?");
  await expect(similar).toContainText("Inga liknande ärenden det senaste året.");

  // Riskregistret visar ärendena som är kopplade till risken.
  await page.goto("/risks");
  const linked = page.getByRole("region", { name: "Kopplat till riskerna" });
  await expect(linked.getByRole("listitem")).toHaveCount(2);
  await expect(linked).toContainText("En kollega tappade balansen på stegen");
  await expect(linked.getByRole("listitem").first()).toContainText("Fallrisk vid arbete på stege");

  // Utan modulen Risker finns ingen koppling, bara en rad om att den går att slå på. Utökad fungerar ändå.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Risker" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Risker" })).toBeVisible();
  await page.goto("/reports");
  await page.getByRole("link", { name: /Stegen gled på det hala golvet/ }).click();
  await expect(register).toHaveCount(0);
  await expect(page.getByText("Slå på modulen Risker under Inställningar")).toBeVisible();
  await expect(page.getByRole("region", { name: "Rapporten" })).not.toContainText("Fallrisk vid arbete på stege");
  await expect(page.getByRole("region", { name: "Utred och åtgärda" })).toBeVisible();
});
