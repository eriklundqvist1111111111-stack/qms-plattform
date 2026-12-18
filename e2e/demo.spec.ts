import { expect, test } from "@playwright/test";

const OWNER_KEY = "e2e-agarnyckel-0123456789";

test("demon är inte öppen: man anmäler sig, och ägaren släpper in med en personlig länk", async ({ page, browser }) => {
  // Hemsidan har ingen demoknapp, och den gamla adressen leder till anmälan i stället för in i demon.
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Prova demon" })).toHaveCount(0);
  for (const path of ["/demo", "/demo?role=staff"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/#demo$/);
  }
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/login/);
  await page.getByRole("link", { name: "Vill du prova demon? Anmäl dig här" }).click();
  await expect(page).toHaveURL(/\/#demo$/);

  // Anmälan: namn, företag och e-post. Inget öppnas.
  const size = page.viewportSize()!.width < 700 ? "mobil" : "dator";
  const email = `kim-${size}-${Date.now()}@test.invalid`;
  const signup = page.getByRole("region", { name: "Vill du prova?" });
  await signup.getByLabel("Ditt namn").fill("Kim Ek");
  await signup.getByLabel("Företag").fill(`Lindens Mekaniska ${size}`);
  await signup.getByLabel("E-post").fill(email);
  await signup.getByRole("button", { name: "Anmäl mig till demon" }).click();
  await expect(signup.getByRole("status")).toHaveText(`Tack! Vi hör av oss till ${email} med en länk till demon.`);
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/login/);

  // Ägarsidan öppnas bara med nyckeln.
  await page.goto("/owner?tab=demo");
  await expect(page.getByRole("heading", { name: "Ägarsidan", level: 1 })).toBeVisible();
  await expect(page.getByText(email)).toHaveCount(0);
  await page.getByLabel("Nyckel").fill("fel-nyckel-som-inte-finns");
  await page.getByRole("button", { name: "Öppna", exact: true }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Fel nyckel.");
  await page.getByLabel("Nyckel").fill(OWNER_KEY);
  await page.getByRole("button", { name: "Öppna", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Anmälningar till demon" })).toBeVisible();
  const row = page.getByRole("listitem").filter({ hasText: email });
  await expect(row).toContainText("Kim Ek");
  await expect(row).toContainText(`Lindens Mekaniska ${size}`);
  await expect(row).toContainText("Ny");

  // Ägaren skapar länken. Den visas en gång, med ett färdigt e-brev.
  await row.getByRole("button", { name: "Skapa demolänk" }).click();
  const link = await row.getByLabel("Demolänk").inputValue();
  expect(link).toMatch(/\/demo\/[\w-]{30,}$/);
  await expect(row).toContainText("Skicka länken till Kim Ek. Den gäller i 14 dagar och visas bara nu.");
  await expect(row).toContainText("Länken gäller till");
  await expect(row.getByRole("link", { name: "Öppna i e-post" })).toHaveAttribute("href", new RegExp(`^mailto:${email}\\?subject=`));

  // Besökaren öppnar sin länk i en egen webbläsare och är inne i demon, även som en annan roll.
  const visitor = await browser.newContext();
  const p = await visitor.newPage();
  await p.goto(link);
  await expect(p).toHaveURL(/\/overview$/);
  await expect(p.getByText("Det här är en demo med påhittade uppgifter.")).toBeVisible();
  await p.goto(`${link}?role=reader`);
  await expect(p).toHaveURL(/\/overview$/);
  await expect(p.getByRole("link", { name: "Lägg till en åtgärd" })).toHaveCount(0);
  await visitor.close();
  await page.reload();
  await expect(row).toContainText("Öppnad 2 gånger");

  // Tas anmälan bort slutar länken gälla.
  await row.getByRole("button", { name: "Ta bort" }).click();
  await expect(page.getByText(email)).toHaveCount(0);
  const late = await browser.newContext();
  const p2 = await late.newPage();
  await p2.goto(link);
  await expect(p2).toHaveURL(/\/\?demo=expired#demo$/);
  await expect(p2.locator("p[role=alert]")).toHaveText("Demolänken gäller inte längre. Anmäl dig igen, så skickar vi en ny.");
  await late.close();

  // Ägaren kan lägga in någon själv, och låsa sidan när hen är klar.
  await page.getByText("+ Lägg till någon själv").click();
  const own = `egen-${size}-${Date.now()}@test.invalid`;
  await page.getByLabel("Ditt namn").fill("Lo Berg");
  // Ägarsidan har också en del som heter Företag: peka ut fältet.
  await page.locator("#add-company").fill("Bergs Plåt");
  await page.locator("#add-email").fill(own);
  await page.getByRole("button", { name: "Lägg till", exact: true }).click();
  const added = page.getByRole("listitem").filter({ hasText: own });
  await expect(added).toContainText("Ny");
  await added.getByRole("button", { name: "Ta bort" }).click();
  await expect(page.getByText(own)).toHaveCount(0);
  await page.getByRole("button", { name: "Lås sidan" }).click();
  await expect(page.getByLabel("Nyckel")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Anmälningar till demon" })).toHaveCount(0);
});
