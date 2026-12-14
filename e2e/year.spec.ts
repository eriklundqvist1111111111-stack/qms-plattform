import { expect, test } from "@playwright/test";
import { addMonths, todayIso } from "../src/core/dates";
import { nav, openDemo, unique } from "./helpers";

const rows = (page: import("@playwright/test").Page) => page.getByRole("main").locator("tbody tr");

test("Året: det som ska göras först står överst, med läge i ord", async ({ page }) => {
  await openDemo(page);
  await nav(page).getByRole("link", { name: "Året" }).click();
  await expect(page.getByRole("heading", { name: "Året", level: 1 })).toBeVisible();
  await expect(page.getByText("5 aktiviteter. 1 är försenade och 1 ska göras inom 30 dagar.")).toBeVisible();
  await expect(rows(page)).toHaveCount(5);
  await expect(rows(page).first()).toContainText("Skyddsrond");
  await expect(rows(page).first()).toContainText("Varje kvartal");
  await expect(rows(page).first()).toContainText("Lena Holm");
  await expect(rows(page).first()).toContainText("Försenad");
  await expect(rows(page).nth(1)).toContainText("Kontroll av brandskyddet");
  await expect(rows(page).nth(1)).toContainText("Inom 4 dagar");
  await expect(rows(page).last()).toContainText("Planerad");

  await page.getByRole("link", { name: /^Försenade \(1\)$/ }).click();
  await expect(page).toHaveURL(/\/year\?status=late$/);
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole("link", { name: /^Planerade \(3\)$/ }).click();
  await expect(rows(page)).toHaveCount(3);

  // Aktivitetens sida: uppgifterna, nästa gång och historiken.
  await page.goto("/year");
  await rows(page).first().getByRole("link").click();
  await expect(page.getByRole("heading", { name: "Skyddsrond", level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Uppgifter" })).toContainText("Protokollet sparas under Arbetsmiljö / Skyddsronder.");
  await expect(page.getByRole("region", { name: "Nästa gång" })).toContainText("Försenad 6 dagar");
  const history = page.getByRole("region", { name: "Historik" }).locator("tbody tr");
  await expect(history).toHaveCount(2);
  await expect(history.first()).toContainText("Lena Holm");
  await expect(history.first()).toContainText("Tre brister, alla inlagda i handlingsplanen.");
});

test("en ny aktivitet: lägg in, markera som gjord, ändra och ta bort", async ({ page }) => {
  await openDemo(page);
  await page.goto("/year");
  await page.getByRole("link", { name: "Ny aktivitet" }).click();
  const name = unique(page, "Provrond");
  await page.getByLabel("Vad ska göras").fill(name);
  await page.getByLabel("Hur ofta").selectOption({ label: "Varje halvår" });
  await page.getByLabel("Nästa gång").fill("2026-12-01");
  await page.getByLabel("Ansvarig").selectOption({ label: "Johan Berg" });
  await page.getByLabel("Anteckning").fill("Gå igenom hela lagret.");
  await page.getByRole("button", { name: "Lägg in aktiviteten" }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  const details = page.getByRole("region", { name: "Uppgifter" });
  await expect(details).toContainText("Varje halvår");
  await expect(details).toContainText("Johan Berg");
  await expect(details).toContainText("Gå igenom hela lagret.");
  const next = page.getByRole("region", { name: "Nästa gång" });
  await expect(next).toContainText("2026-12-01");
  await expect(next).toContainText("Försenad");
  await expect(next).toContainText("Inte gjord än");
  await expect(page.getByRole("region", { name: "Historik" })).toContainText("Inget är registrerat än.");

  // Nu är två försenade: översikten samlar dem på en rad som leder till listan.
  await page.goto("/overview");
  const todo = page.getByRole("region", { name: "Gör det här först" }).getByRole("listitem");
  await expect(todo.nth(1)).toContainText("2 aktiviteter i Året är försenade");
  await todo.nth(1).getByRole("link").click();
  await expect(page).toHaveURL(/\/year\?status=late$/);
  await rows(page).filter({ hasText: name }).getByRole("link").click();

  // Markera som gjord i dag: nästa gång räknas från i dag, och historiken får en rad.
  const today = todayIso();
  const done = page.getByRole("region", { name: "Markera som gjord" });
  await expect(done.getByLabel("Gjordes")).toHaveValue(today);
  await expect(done).toContainText(`Nästa gång blir ${addMonths(today, 6)}`);
  await done.getByLabel("Hur gick det?").fill("Utan anmärkning.");
  await done.getByRole("button", { name: "Markera som gjord" }).click();
  await expect(next).toContainText(addMonths(today, 6));
  await expect(next).toContainText("Planerad");
  await expect(next).toContainText(`Gjordes senast ${today}`);
  const history = page.getByRole("region", { name: "Historik" }).locator("tbody tr");
  await expect(history).toHaveCount(1);
  await expect(history.first()).toContainText("Anna Ek");
  await expect(history.first()).toContainText("Utan anmärkning.");

  // Ändra uppgifterna.
  await page.getByText("Ändra uppgifterna").click();
  await details.getByLabel("Vad ska göras").fill(`${name}, ändrad`);
  await details.getByLabel("Hur ofta").selectOption({ label: "Varje år" });
  await details.getByRole("button", { name: "Spara", exact: true }).click();
  await expect(page.getByRole("heading", { name: `${name}, ändrad`, level: 1 })).toBeVisible();
  await expect(details.locator("dl")).toContainText("Varje år");

  // Allt står i ändringsloggen, med namn i stället för id.
  await page.goto("/log");
  const log = page.getByRole("main").getByRole("listitem");
  await expect(log.filter({ hasText: `Ändrade aktiviteten ${name}, ändrad` })).toContainText("Varje halvår");
  await expect(log.filter({ hasText: `Markerade ${name} som gjord` })).toContainText("Utan anmärkning.");
  await expect(log.filter({ hasText: `Nästa gång för ${name} flyttades` })).toBeVisible();
  await expect(log.filter({ hasText: `Lade till aktiviteten ${name}` }).last()).toContainText("Johan Berg");

  // Ta bort: rutan ska kryssas i.
  await page.goto("/year");
  await rows(page).filter({ hasText: name }).getByRole("link").click();
  await page.getByText("Ta bort aktiviteten").first().click();
  await page.getByRole("button", { name: "Ta bort aktiviteten" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Kryssa i rutan för att ta bort.");
  await page.getByLabel("Ja, ta bort aktiviteten och historiken").check();
  await page.getByRole("button", { name: "Ta bort aktiviteten" }).click();
  await expect(page).toHaveURL(/\/year$/);
  await expect(rows(page)).toHaveCount(5);
});

test("översikten visar Året, och rollerna styr vad som går att göra", async ({ page }) => {
  await openDemo(page, "reader");
  const upcoming = page.getByRole("region", { name: "Året" });
  await expect(upcoming.locator("tbody tr")).toHaveCount(5);
  await expect(upcoming.locator("tbody tr").first()).toContainText("Skyddsrond");
  await expect(upcoming.locator("tbody tr").first()).toContainText("Försenad");
  await upcoming.getByRole("link", { name: "Visa alla" }).click();
  await expect(page).toHaveURL(/\/year$/);
  // Läsaren ser allt men kan inte lägga in, ändra eller markera som gjord.
  await expect(page.getByRole("link", { name: "Ny aktivitet" })).toHaveCount(0);
  await rows(page).first().getByRole("link").click();
  await expect(page.getByRole("region", { name: "Historik" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Markera som gjord" })).toHaveCount(0);
  await expect(page.getByText("Ändra uppgifterna")).toHaveCount(0);
  await page.goto("/year/new");
  await expect(page).toHaveURL(/\/overview$/);

  // Personalen lägger in och markerar som gjord, men tar inte bort.
  await openDemo(page, "staff");
  await page.goto("/year");
  await expect(page.getByRole("link", { name: "Ny aktivitet" })).toBeVisible();
  await rows(page).first().getByRole("link").click();
  await expect(page.getByRole("region", { name: "Markera som gjord" })).toBeVisible();
  await expect(page.getByText("Ta bort aktiviteten")).toHaveCount(0);
});
