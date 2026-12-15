import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { addMonths, todayIso } from "../src/core/dates";
import { readFirstSheet } from "../src/core/excel";
import { nav, newCompany, openDemo, unique } from "./helpers";

// Revisionsmappen (docs/revision.md): allt för en period som en mapp att ladda ner. Kravlistorna som sidor,
// en Excel-fil för varje del av appen som är på, ändringsloggen och en textfil som säger vad som finns.

/** Laddar ner mappen med knappen och packar upp den. Svarar med filnamnet och filerna, utan mappens namn. */
async function downloadFolder(page: Page): Promise<{ name: string; dir: string; files: Record<string, Uint8Array> }> {
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Ladda ner mappen" }).click()]);
  const all = unzipSync(new Uint8Array(await readFile(await file.path())));
  const dirs = [...new Set(Object.keys(all).map((p) => p.split("/")[0]!))];
  expect(dirs).toHaveLength(1);
  const dir = dirs[0]!;
  return { name: file.suggestedFilename(), dir, files: Object.fromEntries(Object.entries(all).map(([p, data]) => [p.slice(dir.length + 1), data])) };
}

test("revisionsmappen: kravlistan, en fil för varje del som är på, ändringsloggen och textfilen", async ({ page }) => {
  const company = unique(page, "Mappföretaget");
  await newCompany(page, { company, admin: "Mona Mapp" });
  const today = todayIso();
  const from = addMonths(today, -12);

  await page.goto("/compliance");
  await page.getByRole("link", { name: "Revisionsmappen" }).click();
  await expect(page.getByRole("heading", { name: "Revisionsmappen", level: 1 })).toBeVisible();
  await expect(page.getByText("Bara delar som är påslagna kommer med.")).toBeVisible();
  // Perioden är det senaste året, om inget annat väljs.
  await expect(page.getByLabel("Från och med")).toHaveValue(from);
  await expect(page.getByLabel("Till och med")).toHaveValue(today);

  const folder = await downloadFolder(page);
  expect(folder.name).toBe(`revisionsmapp-${from}-${today}.zip`);
  expect(folder.dir).toBe(`Revisionsmapp ${company} ${from} ${today}`);
  // Paketet Allmänt har inte leverantörer och utrustning: de filerna finns inte.
  expect(Object.keys(folder.files).sort()).toEqual(
    [
      "Arbetsmiljö.xlsx", "Avvikelser.xlsx", "Brandskydd.xlsx", "Dokument.xlsx", "Handlingsplan.xlsx", "Introduktion.xlsx", "Kompetens.xlsx", "Kontroller.xlsx", "Krisplan.xlsx", "Krisplanens telefonlista.xlsx", "Ledningens genomgång.xlsx",
      "Kravlistor/Systematiskt arbetsmiljöarbete.html", "Läs mig.txt", "Risker.xlsx", "Riskgenomgångar.xlsx", "Året, gjort under perioden.xlsx", "Året.xlsx", "Ändringslogg.xlsx",
    ].sort(),
  );

  // Kravlistan går att öppna utan appen: krav för krav, med läget i ord.
  const list = strFromU8(folder.files["Kravlistor/Systematiskt arbetsmiljöarbete.html"]!);
  expect(list).toContain("<h1>Systematiskt arbetsmiljöarbete</h1>");
  expect(list).toContain(company);
  expect(list).toContain("Det finns en arbetsmiljöpolicy som säger hur ni vill ha det på jobbet.");
  expect(list).toContain("Arbetsmiljö: Ingen arbetsmiljöpolicy är fastställd.");
  expect(list).toContain(">Brist<");
  expect(list).not.toContain("<script");

  // Varje Excel-fil har rubrikerna överst, även när det inte finns några rader.
  const reports = await readFirstSheet(folder.files["Avvikelser.xlsx"]!);
  expect(reports).toHaveLength(1);
  expect(reports[0]!.slice(0, 3)).toEqual(["Nr", "Kom in", "Sort"]);
  // Ändringsloggen för perioden: företaget lades upp i dag, så något står där.
  const log = await readFirstSheet(folder.files["Ändringslogg.xlsx"]!);
  expect(log[0]).toEqual(["Nr", "När", "Vem", "Vad", "Ändringar"]);
  expect(log.length).toBeGreaterThan(1);

  // Textfilen säger vad mappen innehåller.
  const readme = strFromU8(folder.files["Läs mig.txt"]!);
  for (const part of [`Revisionsmapp för ${company}`, `Period: ${from} till ${today}.`, `Skapad ${today} av Mona Mapp.`, "- Kravlistor/Systematiskt arbetsmiljöarbete.html", "- Avvikelser.xlsx (rader: 0)", `- Ändringslogg.xlsx (rader: ${log.length - 1})`]) {
    expect(readme, part).toContain(part);
  }

  // En period som inte går: första dagen efter den sista, eller en dag i framtiden.
  for (const [a, b] of [[today, from], [from, addMonths(today, 1)], [addMonths(today, -72), today], ["igår", today]]) {
    await page.goto(`/compliance/folder/download?from=${a}&to=${b}`);
    await expect(page).toHaveURL(/\/compliance\/folder\?error=period$/);
    await expect(page.getByRole("main").getByRole("alert")).toHaveText("Välj en period där första dagen ligger före den sista, och den sista inte ligger i framtiden. Högst fem år.");
  }

  // En del som slås på kommer med i nästa mapp.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Slå på Leverantörer" }).click();
  await expect(page.getByRole("switch", { name: "Stäng av Leverantörer" })).toBeVisible();
  await page.goto("/compliance/folder");
  const more = await downloadFolder(page);
  for (const name of ["Leverantörer.xlsx", "Leverantörernas intyg och avtal.xlsx", "Leverantörsbedömningar.xlsx"]) expect(Object.keys(more.files), name).toContain(name);

  // Är Revision avstängd finns varken sidan eller mappen.
  await page.goto("/settings/modules");
  await page.getByRole("switch", { name: "Stäng av Revision" }).click();
  await expect(page.getByRole("switch", { name: "Slå på Revision" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Revision", exact: true })).toHaveCount(0);
  await page.goto("/compliance/folder");
  await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();
  expect((await page.request.get(`/compliance/folder/download?from=${from}&to=${today}`)).status()).toBe(404);
});

test("demons revisionsmapp har alla delar, och bara den ansvariga kan ladda ner den", async ({ page }) => {
  await openDemo(page);
  await page.goto("/compliance/folder");
  const folder = await downloadFolder(page);
  const names = Object.keys(folder.files);
  for (const name of [
    "Kravlistor/Systematiskt arbetsmiljöarbete.html", "Kravlistor/ISO 9001 2026.html", "Avvikelser.xlsx", "Kontroller.xlsx", "Risker.xlsx", "Arbetsmiljö.xlsx", "Brandskydd.xlsx", "Kompetens.xlsx",
    "Leverantörer.xlsx", "Utrustning.xlsx", "Utrustning, gjort under perioden.xlsx", "Handlingsplan.xlsx", "Dokument.xlsx", "Året.xlsx", "Ändringslogg.xlsx", "Läs mig.txt",
  ]) {
    expect(names, name).toContain(name);
  }
  // Registren och händelserna från demon står i filerna.
  const suppliers = await readFirstSheet(folder.files["Leverantörer.xlsx"]!);
  expect(suppliers.map((r) => r[0])).toContain("Stålgrossisten Norr AB");
  const reports = await readFirstSheet(folder.files["Avvikelser.xlsx"]!);
  expect(reports.length).toBeGreaterThan(3);
  expect(reports.flat()).toContain("Bandsåg (V-03)");
  const iso = strFromU8(folder.files["Kravlistor/ISO 9001 2026.html"]!);
  expect(iso).toContain("Leverantörer: Viktiga leverantörer: 2. Alla är bedömda det senaste året.");

  // Personalen och läsaren ser inte länken, och kommer varken till sidan eller till filen.
  for (const role of ["staff", "reader"] as const) {
    await openDemo(page, role);
    await page.goto("/compliance");
    await expect(page.getByRole("link", { name: "Revisionsmappen" })).toHaveCount(0);
    await page.goto("/compliance/folder");
    await expect(page).toHaveURL(/\/overview$/);
    await page.goto(`/compliance/folder/download?from=${addMonths(todayIso(), -1)}&to=${todayIso()}`);
    await expect(page).toHaveURL(/\/overview$/);
  }
});
