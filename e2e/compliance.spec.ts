import { expect, test } from "@playwright/test";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Revision och tillsyn (docs/revision.md): kravlistor där varje krav visar underlaget från modulerna, och
// företagets egna bedömningar. Det första testet lägger upp ett eget företag, så att demon inte ändras.

test("kravlistan: underlag från modulerna, egen bedömning, en brist till handlingsplanen och utskriften", async ({ page }) => {
  const company = unique(page, "Kravföretaget");
  await newCompany(page, { company, admin: "Rita Revision" });
  await nav(page).getByRole("link", { name: "Revision", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Revision och tillsyn", level: 1 })).toBeVisible();
  // Ett nytt företag: handlingsplanen är i ordning (inget är försenat), resten är inte gjort än.
  await expect(page.getByText("1 av 12 krav är i ordning. 9 brister, 1 att se över och 1 inte bedömda.")).toBeVisible();
  const card = page.getByRole("region", { name: "Kravlistor" }).getByRole("listitem").filter({ hasText: "Systematiskt arbetsmiljöarbete" });
  await expect(card).toContainText("1 av 12 krav i ordning");
  await expect(card).toContainText("9 brister");
  await card.getByRole("link", { name: "Öppna listan" }).click();
  await expect(page.getByRole("heading", { name: "Systematiskt arbetsmiljöarbete", level: 1 })).toBeVisible();
  await expect(page.getByText("Källa: Arbetsmiljöverkets föreskrifter AFS 2023:1")).toBeVisible();
  const req = (key: string) => page.locator(`#sam-${key}`);

  // Varje krav visar var det står, läget och underlaget från modulerna, med en länk dit.
  const policy = req("policy");
  await expect(policy).toContainText("7 § Det finns en arbetsmiljöpolicy som säger hur ni vill ha det på jobbet.");
  await expect(policy.getByText("Brist", { exact: true }).first()).toBeVisible();
  await expect(policy).toContainText("Arbetsmiljö: Ingen arbetsmiljöpolicy är fastställd.");
  await expect(policy.getByRole("link", { name: "Öppna" })).toHaveAttribute("href", "/workenv/policy");
  await expect(req("atgarder")).toContainText("Handlingsplanen: Öppna åtgärder: 0. Ingen är försenad.");
  await expect(req("atgarder").getByText("I ordning", { exact: true }).first()).toBeVisible();
  // Ett krav med två underlag får det sämsta läget.
  await expect(req("rutiner")).toContainText("Året: Inget är inlagt i Året.");
  await expect(req("rutiner")).toContainText("Dokument: Inga dokument i registret.");

  // Det appen inte kan se bedömer företaget självt. Allt utom I ordning behöver en mening om varför.
  const fhv = req("foretagshalsovard");
  await expect(fhv.getByText("Inte bedömt", { exact: true })).toBeVisible();
  await expect(fhv).toContainText("Appen har inget underlag för det här kravet. Gör en egen bedömning.");
  await fhv.getByText("Gör en egen bedömning", { exact: true }).click();
  await fhv.getByLabel("Brist", { exact: true }).check();
  await fhv.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(fhv.getByRole("alert")).toHaveText("Skriv en mening om var underlaget finns, eller varför.");
  await fhv.getByLabel("I ordning", { exact: true }).check();
  await fhv.getByLabel("Var finns underlaget, eller varför?").fill("Avtal med Norrlands Företagshälsa, i pärmen Avtal.");
  await fhv.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(fhv.getByText("I ordning", { exact: true }).first()).toBeVisible();
  await expect(fhv).toContainText(/I ordning\. Bedömt av Rita Revision \d+ [a-z]+\./);
  await expect(fhv).toContainText("Avtal med Norrlands Företagshälsa, i pärmen Avtal.");
  await expect(page.getByText("2 av 12 krav är i ordning. 9 brister, 1 att se över och 0 inte bedömda.")).toBeVisible();

  // Den egna bedömningen gäller före appens underlag, och går att ta bort igen.
  await policy.getByText("Gör en egen bedömning", { exact: true }).click();
  await expect(policy).toContainText("Den egna bedömningen gäller före appens underlag.");
  await policy.getByLabel("I ordning", { exact: true }).check();
  await policy.getByLabel("Var finns underlaget, eller varför?").fill("Policyn sitter på anslagstavlan.");
  await policy.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(policy).toContainText("Appens underlag säger brist. Ta bort den egna bedömningen om den inte gäller längre.");
  await expect(page.getByText("3 av 12 krav är i ordning.")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await policy.getByRole("button", { name: "Ta bort den egna bedömningen" }).click();
  await expect(page.getByText("2 av 12 krav är i ordning.")).toBeVisible();
  await expect(policy).not.toContainText("Policyn sitter på anslagstavlan.");

  // En brist läggs i handlingsplanen, en gång.
  const risk = req("riskbedomning");
  await risk.getByRole("button", { name: "Lägg i handlingsplanen" }).click();
  await expect(page).toHaveURL(/\/plan#a-/);
  const action = page.getByRole("listitem").filter({ hasText: "Åtgärda kravet: Riskerna bedöms skriftligt" });
  await expect(action).toContainText("Från kravlistan Systematiskt arbetsmiljöarbete (11 §).");
  await expect(action.getByRole("link", { name: "Revision och tillsyn" })).toBeVisible();
  await page.goto("/compliance/sam");
  await expect(risk.getByRole("link", { name: /^Finns i handlingsplanen: Åtgärda kravet: Riskerna bedöms skriftligt/ })).toBeVisible();
  await expect(risk.getByRole("button", { name: "Lägg i handlingsplanen" })).toHaveCount(0);

  // Utskriften är det revisorn eller inspektören får: krav för krav, med läge, underlag och egna bedömningar.
  await page.getByRole("link", { name: "Utskrift" }).click();
  const doc = page.getByRole("article");
  await expect(doc.getByRole("heading", { name: "Systematiskt arbetsmiljöarbete", level: 2 })).toBeVisible();
  await expect(doc).toContainText(`${company}, `);
  await expect(doc).toContainText("Källa: Arbetsmiljöverkets föreskrifter AFS 2023:1");
  await expect(doc).toContainText("2 av 12 krav är i ordning.");
  await expect(doc).toContainText("7 § Det finns en arbetsmiljöpolicy");
  await expect(doc).toContainText("Arbetsmiljö: Ingen arbetsmiljöpolicy är fastställd.");
  await expect(doc).toContainText("Egen bedömning: Avtal med Norrlands Företagshälsa, i pärmen Avtal.");
  await expect(page.getByRole("button", { name: "Skriv ut" })).toBeVisible();

  // Allt står i ändringsloggen.
  await page.goto("/log");
  for (const text of ["Bedömde kravet 15 § i Systematiskt arbetsmiljöarbete: i ordning", "Bedömde kravet 7 § i Systematiskt arbetsmiljöarbete: i ordning", "Tog bort den egna bedömningen av kravet 7 § i Systematiskt arbetsmiljöarbete"]) await expect(page.getByText(text, { exact: true }).first()).toBeVisible();

  // Underlag från en avstängd modul syns inte: kravet är då inte bedömt, i stället för en brist.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Arbetsmiljö" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Arbetsmiljö" })).toBeVisible();
  await page.goto("/compliance/sam");
  await expect(policy.getByText("Inte bedömt", { exact: true })).toBeVisible();
  await expect(policy).not.toContainText("Arbetsmiljö:");
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Arbetsmiljö" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Arbetsmiljö" })).toBeVisible();

  // En avstängd modul syns inte, och dess sidor finns inte. Det som är sparat ligger kvar.
  await page.getByRole("switch", { name: "Stäng av Revision och tillsyn" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Revision och tillsyn" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Revision", exact: true })).toHaveCount(0);
  for (const path of ["/compliance", "/compliance/sam", "/compliance/sam/print"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  }
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Revision och tillsyn" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Revision och tillsyn" })).toBeVisible();
  await page.goto("/compliance/sam");
  await expect(fhv).toContainText("Avtal med Norrlands Företagshälsa, i pärmen Avtal.");
  // En lista som inte finns.
  await page.goto("/compliance/finns-inte");
  await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
});

test("demon visar läget från det som är gjort i modulerna, och bara den ansvariga bedömer", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Revision", exact: true }).click();
  await expect(page.getByText(/^\d+ av 12 krav är i ordning\. \d+ brister, \d+ att se över och 0 inte bedömda\.$/)).toBeVisible();
  // Ingen siffra i menyn: kravlistorna larmar inte.
  await expect(nav(page).getByRole("link", { name: "Revision", exact: true })).toHaveText("Revision");
  await page.getByRole("link", { name: "Öppna listan" }).click();
  const req = (key: string) => page.locator(`#sam-${key}`);
  await expect(req("policy")).toContainText("Arbetsmiljö: Arbetsmiljöpolicyn är fastställd.");
  await expect(req("policy").getByText("I ordning", { exact: true }).first()).toBeVisible();
  await expect(req("riskbedomning")).toContainText("Risker: Riskbedömningen är gjord, och gås igenom varje år.");
  // Demons egna bedömningar: en att se över, och två i ordning där appen inte ser underlaget.
  await expect(req("instruktioner").getByText("Se över", { exact: true }).first()).toBeVisible();
  await expect(req("instruktioner")).toContainText("Den för arbete på höjd saknas.");
  await expect(req("foretagshalsovard")).toContainText("Bedömt av Anna Ek");
  await expect(req("policy").getByText("Gör en egen bedömning", { exact: true })).toBeVisible();

  // Personalen och läsaren ser listan och utskriften, men bedömer inte och lägger inget i handlingsplanen.
  for (const role of ["staff", "reader"] as const) {
    await openDemo(page, role);
    await page.goto("/compliance/sam");
    await expect(req("policy")).toContainText("Arbetsmiljö: Arbetsmiljöpolicyn är fastställd.");
    await expect(page.getByText("Gör en egen bedömning", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Ändra den egna bedömningen")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Lägg i handlingsplanen" })).toHaveCount(0);
    await page.getByRole("link", { name: "Utskrift" }).click();
    await expect(page.getByRole("article")).toContainText("15 § Ni anlitar företagshälsovård");
  }
});
