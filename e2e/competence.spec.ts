import { expect, test } from "@playwright/test";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Kompetens (docs/kompetens.md): personalen, kompetenserna, kurser och intyg med slutdatum, och introduktionen.
// Det första testet lägger upp ett eget företag, så att demons översikt inte ändras.

test("kompetensen: personal, kompetenser, ett intyg som har gått ut, och introduktionen", async ({ page }) => {
  const company = unique(page, "Kompetensföretaget");
  await newCompany(page, { company, admin: "Kim Kompetens" });
  await nav(page).getByRole("link", { name: "Kompetens", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Kompetens", level: 1 })).toBeVisible();
  await expect(page.getByText("Ingen personal inlagd än.")).toBeVisible();
  const people = page.getByRole("region", { name: "Personal", exact: true });
  await expect(people).toContainText("Lägg in de som arbetar hos er");

  // Personalen: namnet krävs och kan inte finnas två gånger. En inloggning kan kopplas till personen.
  await page.locator("#new-staff-name").fill("Omar Said");
  await page.locator("#new-staff-title").fill("Truckförare");
  await page.getByRole("button", { name: "Lägg till personen" }).click();
  await expect(people.getByRole("link", { name: "Omar Said" })).toBeVisible();
  // Formuläret står kvar öppet, så att flera kan läggas in i rad.
  await page.locator("#new-staff-name").fill("omar said");
  await page.getByRole("button", { name: "Lägg till personen" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Det finns redan en person med det namnet.");
  await page.locator("#new-staff-name").fill("Elin Vik");
  await page.locator("#new-staff-user").selectOption({ label: "Kim Kompetens" });
  await page.getByRole("button", { name: "Lägg till personen" }).click();
  await expect(people.getByRole("link", { name: "Elin Vik" })).toBeVisible();
  await expect(people.getByRole("listitem").filter({ hasText: "Omar Said" }).first()).toContainText("Truckförare");

  // Kompetenserna: ett förslag fyller i namnet och giltighetstiden.
  await page.getByRole("link", { name: "Kompetenserna" }).click();
  await expect(page.getByRole("heading", { name: "Kompetenser", level: 1 })).toBeVisible();
  await expect(page.getByText("Inga kompetenser än. Börja med ett förslag, eller skriv en egen.")).toBeVisible();
  await page.getByRole("button", { name: "Heta arbeten", exact: true }).click();
  await expect(page.locator("#new-skill-name")).toHaveValue("Heta arbeten");
  await expect(page.locator("#new-skill-months")).toHaveValue("60");
  await page.getByRole("button", { name: "Lägg till kompetensen" }).click();
  const skills = page.getByRole("region", { name: "Kompetenser", exact: true });
  await expect(skills.getByRole("listitem").filter({ hasText: "Heta arbeten" })).toContainText("Gäller i 60 månader · 0 personer har den");
  // Förslaget som redan finns visas inte längre.
  await expect(page.getByRole("button", { name: "Heta arbeten", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Brandskyddsutbildning", exact: true }).click();
  await expect(page.locator("#new-skill-all")).toBeChecked();
  await page.getByRole("button", { name: "Lägg till kompetensen" }).click();
  const brand = skills.getByRole("listitem").filter({ hasText: "Brandskyddsutbildning" });
  await expect(brand).toContainText("Alla ska ha den");
  await expect(brand).toContainText("Gäller i 36 månader");
  await page.locator("#new-skill-name").fill("heta arbeten");
  await page.getByRole("button", { name: "Lägg till kompetensen" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Det finns redan en kompetens med det namnet.");

  // Det alla ska ha visas som Saknas hos var och en.
  await page.getByRole("link", { name: "Till kompetensen" }).click();
  await expect(page.getByText("2 personer. 0 har gått ut, 0 går ut inom 30 dagar och 2 saknas.")).toBeVisible();
  const omar = people.getByRole("listitem").filter({ hasText: "Omar Said" }).first();
  await expect(omar.getByRole("listitem").filter({ hasText: "Brandskyddsutbildning" })).toContainText("Saknas");

  // Ett intyg som gick ut för länge sedan: det brådskar, och syns i menyn och på översikten.
  await page.getByRole("link", { name: "Registrera en kurs eller ett intyg" }).click();
  await expect(page.getByRole("heading", { name: "Registrera en kurs eller ett intyg", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.getByLabel("Vad gäller det?")).toBeFocused();
  await page.getByLabel("Vad gäller det?").selectOption({ label: "Heta arbeten" });
  await expect(page.getByText("Gäller i 60 månader", { exact: true })).toBeVisible();
  await page.getByLabel("När?").fill("2020-05-10");
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Välj minst en person.");
  await page.getByLabel("Omar Said").check();
  await page.getByLabel("Anteckning (frivilligt)").fill("Intyg 4471");
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText("Sparat.");
  await expect(nav(page).getByRole("link", { name: /^Kompetens/ })).toContainText("1 har gått ut");
  await page.goto("/overview");
  const todo = page.getByRole("region", { name: "Gör det här först" });
  await expect(todo.getByRole("listitem").first()).toContainText("Heta arbeten har gått ut för Omar Said");
  await expect(todo.getByRole("listitem").first()).toContainText("Brådskar");
  await todo.getByRole("link", { name: /Heta arbeten har gått ut för Omar Said/ }).click();

  // Personens sida: läget, och en ny kurs som ersätter den gamla. Den gamla ligger kvar som tidigare tillfälle.
  await expect(page.getByRole("heading", { name: "Omar Said", level: 1 })).toBeVisible();
  const own = page.getByRole("region", { name: "Kompetenser", exact: true });
  const heta = own.getByRole("listitem").filter({ hasText: "Heta arbeten" });
  await expect(heta).toContainText("Har gått ut");
  await expect(heta).toContainText("Gick ut 10 maj 2025. Från 10 maj 2020");
  await expect(heta).toContainText("Intyg 4471");
  await page.getByRole("link", { name: "Registrera en kurs eller ett intyg" }).click();
  await expect(page.getByLabel("Omar Said")).toBeChecked();
  await page.getByLabel("Vad gäller det?").selectOption({ label: "Heta arbeten" });
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText("Sparat.");
  // Brandskyddsutbildningen för båda på en gång, med ett eget slutdatum.
  await page.getByLabel("Vad gäller det?").selectOption({ label: "Brandskyddsutbildning" });
  await page.getByLabel("När?").fill("2026-03-10");
  await page.getByLabel("Gäller till (frivilligt)").fill("2031-03-10");
  await page.getByLabel("Omar Said").check();
  await page.getByLabel("Elin Vik").check();
  await page.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText("Sparat för 2 personer.");
  await page.getByRole("link", { name: "Till kompetensen" }).click();
  await expect(page.getByRole("heading", { name: "Omar Said", level: 1 })).toBeVisible();
  await expect(heta.getByText("Gäller", { exact: true })).toBeVisible();
  await expect(heta).toContainText("Tidigare tillfällen (1)");
  await expect(own.getByRole("listitem").filter({ hasText: "Brandskyddsutbildning" })).toContainText("Gäller till 10 mars 2031");
  await expect(nav(page).getByRole("link", { name: /^Kompetens/ })).toHaveText("Kompetens");

  // Introduktionen bockas av punkt för punkt.
  const intro = page.getByRole("region", { name: "Introduktion", exact: true });
  await expect(intro).toContainText("0 av 9 punkter är gjorda.");
  await expect(intro.getByText("Inte klar", { exact: true })).toBeVisible();
  const boxes = intro.getByRole("checkbox");
  await expect(boxes).toHaveCount(9);
  for (let i = 0; i < 9; i++) await boxes.nth(i).check();
  await expect(intro).toContainText(/Introduktionen är klar sedan \d+ [a-z]+\./);
  await expect(intro.getByText("Klar", { exact: true })).toBeVisible();

  // Guiden ser introduktionen, och Året visar när intygen går ut.
  await page.goto("/guide/arbetsmiljo");
  await expect(page.getByText("Appen ser en klar introduktion under Kompetens.")).toBeVisible();
  await page.goto("/year");
  await expect(page.getByRole("main")).toContainText("Heta arbeten: Omar Said");
  await expect(page.getByRole("main")).toContainText("Brandskyddsutbildning: Elin Vik");

  // Allt står i ändringsloggen.
  await page.goto("/log");
  for (const text of ["Lade till Omar Said i kompetensregistret", "Lade till kompetensen Heta arbeten", "Registrerade Heta arbeten för Omar Said", "Bockade av introduktionen för Omar Said"]) await expect(page.getByText(text, { exact: true }).first()).toBeVisible();

  // Den som har slutat visas inte i listan, men finns kvar.
  await page.goto("/competence");
  await people.getByRole("link", { name: "Omar Said" }).click();
  await page.getByRole("button", { name: "Har slutat", exact: true }).click();
  await expect(page.getByRole("button", { name: "Arbetar här igen" })).toBeVisible();
  await page.getByRole("link", { name: "Till kompetensen" }).click();
  await expect(page.getByText("1 person. 0 har gått ut, 0 går ut inom 30 dagar och 0 saknas.")).toBeVisible();
  await expect(people.getByRole("link", { name: "Omar Said" })).toHaveCount(0);
  await page.getByRole("link", { name: "Visa även de som har slutat" }).click();
  await expect(people.getByRole("listitem").filter({ hasText: "Omar Said" }).first()).toContainText("Har slutat");

  // En avstängd modul syns inte, och dess sidor finns inte. Det som är sparat ligger kvar.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Kompetens" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Kompetens" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Kompetens", exact: true })).toHaveCount(0);
  for (const path of ["/competence", "/competence/skills", "/competence/record"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  }
  // Guiden ställer frågan ändå, men utan länken till modulen.
  await page.goto("/guide/arbetsmiljo");
  await expect(page.getByRole("link", { name: "Bocka av introduktionen under Kompetens" })).toHaveCount(0);
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Kompetens" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Kompetens" })).toBeVisible();
  await page.goto("/competence");
  await expect(people.getByRole("link", { name: "Elin Vik" })).toBeVisible();
});

test("demon har ett kompetensregister, och rollerna styr vad som går att göra", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Kompetens", exact: true }).click();
  await expect(page.getByText("5 personer. 0 har gått ut, 1 går ut inom 30 dagar och 1 saknas.")).toBeVisible();
  // Inget har gått ut i demon: ingen siffra i menyn.
  await expect(nav(page).getByRole("link", { name: "Kompetens", exact: true })).toHaveText("Kompetens");
  const people = page.getByRole("region", { name: "Personal", exact: true });
  const row = (name: string) => people.getByRole("listitem").filter({ hasText: name }).first();
  await expect(row("Lena Holm").getByRole("listitem").filter({ hasText: "Första hjälpen och HLR" })).toContainText("Går ut snart");
  await expect(row("Elin Vik").getByRole("listitem").filter({ hasText: "Brandskyddsutbildning" })).toContainText("Saknas");
  await expect(row("Elin Vik").getByRole("listitem").filter({ hasText: "Introduktion" })).toContainText("Inte klar");
  await expect(row("Elin Vik")).toContainText("Introduktion (5 av 9)");
  await expect(row("Omar Said").getByRole("listitem").filter({ hasText: "Truckförare" })).toContainText("Gäller");
  await expect(page.getByText("+ Ny person")).toBeVisible();

  // Personalen får registrera en kurs och bocka av introduktionen, men lägger inte upp personer eller kompetenser.
  await openDemo(page, "staff");
  await page.goto("/competence");
  await expect(page.getByText("+ Ny person")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Registrera en kurs eller ett intyg" })).toBeVisible();
  await page.goto("/competence/skills");
  await expect(page.getByText("+ Ny kompetens")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Kompetenser", exact: true }).getByRole("listitem").filter({ hasText: "Heta arbeten" })).toContainText("1 person har den");
  await page.goto("/competence");
  await row("Elin Vik").getByRole("link", { name: "Elin Vik" }).click();
  const intro = page.getByRole("region", { name: "Introduktion", exact: true });
  await expect(intro).toContainText("5 av 9 punkter är gjorda.");
  await expect(intro.getByRole("checkbox").first()).toBeEnabled();
  await expect(page.getByText("Ändra uppgifterna")).toHaveCount(0);

  // Läsaren ser allt men kan inte ändra något.
  await openDemo(page, "reader");
  await page.goto("/competence");
  await expect(page.getByRole("link", { name: "Registrera en kurs eller ett intyg" })).toHaveCount(0);
  await row("Elin Vik").getByRole("link", { name: "Elin Vik" }).click();
  await expect(intro.getByRole("checkbox").first()).toBeDisabled();
  await expect(page.getByRole("region", { name: "Kompetenser", exact: true })).toContainText("Alla ska ha den, men den saknas här.");
});
