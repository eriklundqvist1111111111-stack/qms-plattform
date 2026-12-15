import { expect, test } from "@playwright/test";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Krisplanen (docs/krisplan.md): rutinerna steg för steg, telefonlistan, att planen fastställs, kopian i
// mobilen som går att öppna utan täckning, och utskriften. Det första testet lägger upp ett eget kök, så att
// demon inte ändras.

test("krisplanen: kökets rutiner, telefonlistan, fastställa, öppna utan täckning och utskriften", async ({ page, context }) => {
  const company = unique(page, "Kriskaféet");
  await newCompany(page, { company, admin: "Kim Kris", pack: "Kök" });
  const main = page.getByRole("main");
  await nav(page).getByRole("link", { name: "Krisplan", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Krisplan", level: 1 })).toBeVisible();
  await expect(page.getByText("Inte fastställd än.")).toBeVisible();
  await expect(main.getByRole("link", { name: "Ring 112" })).toHaveAttribute("href", "tel:112");

  // Kökets sju rutiner, med förslag på steg. De fälls ut med ett tryck.
  const routines = page.getByRole("region", { name: "Vad har hänt?" });
  await expect(routines.locator("summary")).toHaveText(["Det brinner", "En gäst får en allergisk reaktion", "Gäster blir sjuka av maten", "Hot, våld eller rån", "Strömmen går eller kylarna slutar fungera", "Vattnet är avstängt eller inte drickbart", "En vara återkallas"]);
  await routines.getByText("Det brinner", { exact: true }).click();
  await expect(routines.getByText(/Aldrig vatten på het olja\./)).toBeVisible();
  // Telefonlistan har alltid de fyra numren, och säger att gästers nummer inte hör hemma här.
  const phones = page.getByRole("region", { name: "Telefonlista" });
  await expect(phones.getByRole("link")).toHaveCount(4);
  await expect(phones.getByRole("link", { name: /Giftinformation/ })).toHaveAttribute("href", "tel:0104566700");
  await expect(phones).toContainText("Spara inga nummer till gäster här.");
  // Utan ett eget nummer går planen inte att fastställa.
  await page.getByRole("button", { name: "Fastställ krisplanen" }).click();
  await expect(main.getByRole("alert")).toHaveText("Lägg till minst ett eget nummer i telefonlistan först, till exempel till den ansvariga.");

  // Den ansvariga lägger till ett nummer. Förslagen säger vilka som brukar stå i listan.
  await main.getByRole("link", { name: "Ändra rutinerna och telefonlistan" }).click();
  await expect(page.getByRole("heading", { name: "Ändra krisplanen", level: 1 })).toBeVisible();
  await expect(page.locator("#contact-suggestions option")).toHaveCount(8);
  await page.getByLabel("Vem?").fill("Ägaren Maria");
  await page.getByLabel("Telefonnummer").fill("ring mig");
  await page.getByRole("button", { name: "Lägg till numret" }).click();
  await expect(main.getByRole("alert")).toHaveText("Skriv ett telefonnummer med siffror.");
  await expect(page.getByLabel("Vem?")).toHaveValue("Ägaren Maria");
  await page.getByLabel("Telefonnummer").fill("070-174 06 12");
  await page.getByRole("button", { name: "Lägg till numret" }).click();
  const list = page.getByRole("region", { name: "Telefonlista" });
  await expect(list.getByRole("listitem")).toHaveText([/Ägaren Maria070-174 06 12/]);
  await expect(page.getByLabel("Vem?")).toHaveValue("");

  // En rutin skrivs om så att den stämmer här: minst två steg, ett per rad.
  const edit = page.getByRole("region", { name: "Rutinerna" });
  const robbery = edit.locator("details").filter({ hasText: "Hot, våld eller rån" });
  await expect(robbery).toContainText("Förslag");
  await robbery.locator("summary").click();
  await robbery.getByLabel("Stegen, ett per rad").fill("Ring 112");
  await robbery.getByRole("button", { name: "Spara stegen" }).click();
  await expect(robbery.getByRole("alert")).toHaveText("Skriv minst två steg, ett per rad. Ett steg får vara högst 400 tecken.");
  await robbery.getByLabel("Stegen, ett per rad").fill("1. Gå in på kontoret och lås dörren\n2. Ring 112\n\n- Ring Maria");
  await robbery.getByRole("button", { name: "Spara stegen" }).click();
  await expect(robbery.getByRole("status")).toHaveText("Sparat.");
  await expect(robbery.locator("summary")).toContainText("Ändrad");

  // Planen fastställs, och ska gås igenom med personalen om ett år.
  await main.getByRole("link", { name: "Till krisplanen" }).click();
  await routines.getByText("Hot, våld eller rån", { exact: true }).click();
  await expect(routines.locator("details").filter({ hasText: "Hot, våld eller rån" }).getByRole("listitem")).toHaveText(["Gå in på kontoret och lås dörren", "Ring 112", "Ring Maria"]);
  await expect(phones.getByRole("link")).toHaveCount(5);
  await expect(phones.getByRole("link").first()).toHaveAttribute("href", "tel:0701740612");
  await page.getByRole("button", { name: "Fastställ krisplanen" }).click();
  const status = page.getByRole("region", { name: "Fastställd", exact: true });
  await expect(status).toContainText(/Fastställd .+ av Kim Kris\. Gå igenom den med personalen senast /);
  await expect(status.getByRole("button", { name: "Krisplanen är genomgången igen" })).toBeVisible();
  await expect(page.getByText("Inte fastställd än.")).toHaveCount(0);

  // Guiden ser att rutinen för hot och våld finns, och Året visar nästa genomgång.
  await page.goto("/guide/arbetsmiljo");
  await expect(page.getByText("Appen ser att krisplanen är fastställd. Rutinen för hot, våld och rån finns i den.")).toBeVisible();
  await page.goto("/year");
  await expect(main).toContainText("Gå igenom krisplanen med personalen");

  // Utskriften: telefonlistan först, och sedan varje rutin.
  await page.goto("/crisis");
  await main.getByRole("link", { name: "Utskrift" }).click();
  const print = page.getByRole("article", { name: "Krisplan" });
  await expect(print).toContainText(new RegExp(`${company}, .+\\. Utskriven \\d{4}-\\d\\d-\\d\\d\\. Fastställd \\d{4}-\\d\\d-\\d\\d\\.`));
  await expect(print.getByRole("heading", { level: 3 })).toHaveCount(8);
  await expect(print.locator("tbody tr")).toHaveCount(5);
  await expect(print.locator("tbody tr").first()).toContainText("Ägaren Maria");
  await expect(print).toContainText("Gå in på kontoret och lås dörren");
  await expect(page.getByRole("button", { name: "Skriv ut" })).toBeVisible();

  // Sidan sparas i mobilen, och går att öppna utan täckning med numren och stegen.
  await page.goto("/crisis");
  await expect(page.getByRole("note").filter({ hasText: "Sparad i mobilen. Går att öppna utan täckning." })).toBeVisible();
  await expect.poll(() => page.evaluate(async () => !!(await caches.match("/crisis")))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Krisplan", level: 1 })).toBeVisible();
  await expect(phones.getByRole("link").first()).toContainText("Ägaren Maria");
  await routines.getByText("Hot, våld eller rån", { exact: true }).click();
  await expect(routines.getByText("Gå in på kontoret och lås dörren")).toBeVisible();
  await context.setOffline(false);

  // Tillbaka till förslaget, och numret tas bort. Allt står i ändringsloggen.
  await page.goto("/crisis/edit");
  await robbery.locator("summary").click();
  page.once("dialog", (d) => d.accept());
  await robbery.getByRole("button", { name: "Tillbaka till förslaget" }).click();
  await expect(robbery.locator("summary")).toContainText("Förslag");
  await expect(robbery.getByLabel("Stegen, ett per rad")).toHaveValue(/^Rån: gör som rånaren säger/);
  page.once("dialog", (d) => d.accept());
  await list.getByRole("button", { name: "Ta bort Ägaren Maria" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(0);
  await page.goto("/log");
  for (const text of ["Lade till Ägaren Maria i krisplanens telefonlista", "Skrev om rutinen Hot, våld eller rån i krisplanen", "Fastställde krisplanen", "Gick tillbaka till förslaget för rutinen Hot, våld eller rån i krisplanen", "Tog bort Ägaren Maria ur krisplanens telefonlista"]) {
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
  }

  // En avstängd modul syns inte, och dess sidor finns inte.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Krisplan" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Krisplan" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Krisplan", exact: true })).toHaveCount(0);
  for (const path of ["/crisis/edit", "/crisis/print"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  }
  // Kopian i mobilen visas inte i stället för sidan som inte finns.
  await page.goto("/crisis");
  await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Krisplan" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Krisplan" })).toBeVisible();

  // Vid utloggning tas kopian i mobilen bort.
  await page.goto("/crisis");
  await expect.poll(() => page.evaluate(async () => !!(await caches.match("/crisis")))).toBe(true);
  await page.goto("/settings");
  await main.getByRole("button", { name: "Logga ut" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith("qms-page-")).length)).toBe(0);
});

test("demon har en fastställd krisplan, och bara den ansvariga ändrar och fastställer", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Krisplan", exact: true }).click();
  const main = page.getByRole("main");
  await expect(main).toContainText(/Fastställd .+\. Gås igenom med personalen senast /);
  const routines = page.getByRole("region", { name: "Vad har hänt?" });
  // Verkstaden har modulens tre rutiner, och har skrivit om den för brand.
  await expect(routines.locator("summary")).toHaveText(["Det brinner", "En allvarlig olycka eller akut sjukdom", "Hot eller våld"]);
  await routines.getByText("Det brinner", { exact: true }).click();
  await expect(routines).toContainText("Säg Industrivägen 4 och om alla är ute.");
  await expect(page.getByRole("region", { name: "Telefonlista" }).getByRole("link")).toHaveCount(7);
  await expect(page.getByRole("region", { name: "Fastställd", exact: true })).toContainText("av Anna Ek");
  await expect(main.getByRole("link", { name: "Ändra rutinerna och telefonlistan" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: /^Krisplan/ })).toHaveText("Krisplan");
  // Guiden ser krisplanen.
  await page.goto("/guide/arbetsmiljo");
  await expect(page.getByText("Appen ser att krisplanen är fastställd det senaste året.")).toBeVisible();

  // Personalen och läsaren ser planen och utskriften, men ändrar inget.
  for (const role of ["staff", "reader"] as const) {
    await openDemo(page, role);
    await page.goto("/crisis");
    await expect(routines.locator("summary")).toHaveCount(3);
    await expect(main.getByRole("link", { name: "Utskrift" })).toBeVisible();
    await expect(main.getByRole("link", { name: "Ändra rutinerna och telefonlistan" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Krisplanen är genomgången igen" })).toHaveCount(0);
    await page.goto("/crisis/edit");
    await expect(page).toHaveURL(/\/overview$/);
  }
});
