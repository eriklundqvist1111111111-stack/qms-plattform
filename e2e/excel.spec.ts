import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { readFirstSheet, writeSheet, XLSX_MIME, type Cell } from "../src/core/excel";
import { openDemo } from "./helpers";

const rows = (page: Page) => page.getByRole("main").locator("tbody tr");
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const HEAD = ["ID-nummer", "Titel", "Område", "Typ", "Version", "Signerad", "Gäller i (månader)", "Ägare", "Var filen finns"];

/** Klickar på en länk som laddar ner en Excel-fil, och läser den. */
async function download(page: Page, link: string): Promise<{ name: string; cells: Cell[][] }> {
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: link }).click()]);
  return { name: file.suggestedFilename(), cells: await readFirstSheet(await readFile(await file.path())) };
}

async function removeDocument(page: Page, code: string) {
  await page.goto(`/documents?q=${code}`);
  await rows(page).first().getByRole("link").click();
  await page.getByText("Ta bort dokumentet").first().click();
  await page.getByLabel("Skriv ID-numret för att bekräfta").fill(code);
  await page.getByRole("button", { name: "Ta bort dokumentet" }).click();
  await expect(page).toHaveURL(/\/documents$/);
}

test("Excel: läs in en lista med dokument, se den först, och ta ut registret igen", async ({ page }) => {
  const n = Date.now() % 100_000;
  const [one, two] = [`XLS-1-${n}`, `XLS-2-${n}`];
  await openDemo(page);
  await page.goto("/documents");
  await page.getByRole("link", { name: "Läs in från Excel" }).click();
  await expect(page.getByRole("heading", { name: "Läs in dokument från Excel", level: 1 })).toBeVisible();

  // Mallen har rubrikerna som går att läsa in, och inga rader.
  const template = await download(page, "Hämta en tom mall");
  expect(template.name).toBe("dokument-mall.xlsx");
  expect(template.cells).toEqual([HEAD]);

  // Fel sorts fil, och en fil som inte går att läsa.
  const file = page.getByLabel("Excel-fil (.xlsx)");
  await file.setInputFiles({ name: "lista.csv", mimeType: "text/csv", buffer: Buffer.from("ID;Titel\nA;B") });
  await page.getByRole("button", { name: "Visa vad som kommer in" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Filen ska vara en Excel-fil (.xlsx). En äldre .xls-fil går att spara om som .xlsx i Excel.");
  await file.setInputFiles({ name: "trasig.xlsx", mimeType: XLSX_MIME, buffer: Buffer.from("det här är ingen Excel-fil") });
  await page.getByRole("button", { name: "Visa vad som kommer in" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Filen går inte att läsa. Kontrollera att det är en Excel-fil (.xlsx).");
  await file.setInputFiles({ name: "utan-datum.xlsx", mimeType: XLSX_MIME, buffer: Buffer.from(writeSheet("Lista", [{ title: "ID-nummer" }, { title: "Titel" }], [["A-1", "Utan datum"]])) });
  await page.getByRole("button", { name: "Visa vad som kommer in" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("Hittar inte kolumnen Signerad. Första raden ska ha rubriker.");

  // En riktig lista: två nya dokument, ett som redan finns, en rad med fel och en okänd kolumn.
  const list = writeSheet("Dokument", [...HEAD, "Kommentar"].map((title) => ({ title })), [
    [one, "Inläst rutin", "Kvalitet", "Rutin", 3, day("2026-01-15"), 24, "Lena Holm", "Kvalitet / Rutiner", "från vår gamla lista"],
    [two, "Inläst utan område", null, null, null, "2025-06-01", null, "Okänd Person", null, null],
    ["RUT-012", "Finns redan", "Kvalitet", "Rutin", 9, day("2026-01-15"), 12, null, null, null],
    ["XLS-FEL", "Fel datum", "Kvalitet", "Rutin", 1, "i våras", 12, null, null, null],
  ]);
  await file.setInputFiles({ name: "dokument.xlsx", mimeType: XLSX_MIME, buffer: Buffer.from(list) });
  await page.getByRole("button", { name: "Visa vad som kommer in" }).click();
  const preview = page.getByRole("region", { name: "Det här kommer in" });
  await expect(preview).toContainText("2 dokument läses in.");
  await expect(preview).toContainText("Nya områden läggs till: Övrigt");
  await expect(preview).toContainText("Nya typer läggs till: Övrigt");
  await expect(preview).toContainText(`Ägaren hittades inte bland användarna för 1 dokument. De läses in utan ägare: ${two}`);
  await expect(preview).toContainText("1 finns redan i registret och hoppas över: RUT-012");
  await expect(preview).toContainText("Kolumner som hoppas över: Kommentar");
  await expect(preview).toContainText("1 rad har fel och läses inte in:");
  await expect(preview).toContainText("Rad 5 (XLS-FEL): Datumet i Signerad går inte att läsa. Skriv ÅÅÅÅ-MM-DD.");
  await expect(preview.locator("tbody tr")).toHaveCount(2);

  // Inget är sparat än.
  const other = await page.context().newPage();
  await other.goto("/documents");
  await expect(rows(other)).toHaveCount(6);
  await other.close();

  await preview.getByRole("button", { name: "Läs in 2 dokument" }).click();
  await expect(page.getByRole("status")).toHaveText("2 dokument är inlästa.");
  try {
    await page.getByRole("link", { name: "Öppna registret" }).click();
    await expect(rows(page)).toHaveCount(8);
    await page.goto(`/documents?q=${one}`);
    await rows(page).first().getByRole("link").click();
    const details = page.getByRole("region", { name: "Uppgifter" });
    await expect(details).toContainText("Lena Holm");
    await expect(details).toContainText("Kvalitet / Rutiner");
    await expect(page.getByRole("region", { name: "Gällande version" })).toContainText("Granskas senast 2028-01-15");
    await page.goto("/log");
    await expect(page.getByRole("main").getByRole("listitem").filter({ hasText: `Lade in dokumentet ${one} Inläst rutin` })).toContainText("Lena Holm");

    // Ta ut registret: samma kolumner, plus granskning och läge. Det som togs ut går att läsa in igen.
    await page.goto("/documents");
    const out = await download(page, "Ta ut till Excel");
    expect(out.name).toMatch(/^dokument-\d{4}-\d{2}-\d{2}\.xlsx$/);
    expect(out.cells[0]).toEqual([...HEAD, "Granskas senast", "Status"]);
    expect(out.cells).toHaveLength(9);
    const mine = out.cells.find((r) => r[0] === one)!;
    expect(mine.slice(0, 5)).toEqual([one, "Inläst rutin", "Kvalitet", "Rutin", "3"]);
    expect(mine[5]).toEqual(day("2026-01-15"));
    expect(mine.slice(6, 9)).toEqual([24, "Lena Holm", "Kvalitet / Rutiner"]);
    expect(mine[9]).toEqual(day("2028-01-15"));
    expect(mine[10]).toBe("Planerad");
    expect(out.cells.find((r) => r[0] === two)!.slice(2, 5)).toEqual(["Övrigt", "Övrigt", "1"]);
    await page.goto("/documents/import");
    await page.getByLabel("Excel-fil (.xlsx)").setInputFiles({ name: out.name, mimeType: XLSX_MIME, buffer: Buffer.from(writeSheet("Dokument", out.cells[0]!.map((c) => ({ title: String(c) })), out.cells.slice(1))) });
    await page.getByRole("button", { name: "Visa vad som kommer in" }).click();
    await expect(page.getByRole("region", { name: "Det här kommer in" })).toContainText("Inget i filen går att läsa in.");
    await expect(page.getByRole("region", { name: "Det här kommer in" })).toContainText("8 finns redan i registret och hoppas över");
    await expect(page.getByRole("region", { name: "Det här kommer in" })).toContainText("Kolumner som hoppas över: Granskas senast, Status");
  } finally {
    // Städar, så att testerna efter det här ser samma demo som förut.
    await removeDocument(page, one);
    await removeDocument(page, two);
    await page.goto("/documents/settings");
    // Området och typen som kom med filen står kvar: dokumenten ligger i papperskorgen och kan återställas
    // (docs/papperskorg.md), så det som de använder går inte att ta bort än.
    for (const region of ["Områden", "Typer"]) {
      const row = page.getByRole("region", { name: region }).getByRole("listitem").filter({ has: page.getByRole("textbox", { name: "Byt namn: Övrigt" }) });
      await expect(row).toHaveCount(1);
      await expect(row.getByRole("button", { name: "Ta bort" })).toHaveCount(0);
    }
  }
  await page.goto("/documents");
  await expect(rows(page)).toHaveCount(6);
});

test("Excel: Året går att ta ut, och rollerna styr vem som får läsa in", async ({ page }) => {
  await openDemo(page, "reader");
  await page.goto("/year");
  const year = await download(page, "Ta ut till Excel");
  expect(year.name).toMatch(/^aret-\d{4}-\d{2}-\d{2}\.xlsx$/);
  expect(year.cells[0]).toEqual(["Aktivitet", "Hur ofta (månader)", "Nästa gång", "Ansvarig", "Anteckning", "Gjordes senast", "Status"]);
  expect(year.cells).toHaveLength(6);
  expect(year.cells[1]!.slice(0, 2)).toEqual(["Skyddsrond", 3]);
  expect(year.cells[1]![2]).toBeInstanceOf(Date);
  expect(year.cells[1]![3]).toBe("Lena Holm");
  expect(year.cells[1]![5]).toBeInstanceOf(Date);
  expect(year.cells[1]![6]).toBe("Försenad");

  // Läsaren och personalen får ta ut registret, men bara den ansvariga läser in.
  await page.goto("/documents");
  await expect(page.getByRole("link", { name: "Läs in från Excel" })).toHaveCount(0);
  expect((await download(page, "Ta ut till Excel")).cells).toHaveLength(7);
  await page.goto("/documents/import");
  await expect(page).toHaveURL(/\/overview$/);
  await openDemo(page, "staff");
  await page.goto("/documents");
  await expect(page.getByRole("link", { name: "Ta ut till Excel" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Läs in från Excel" })).toHaveCount(0);
  await page.goto("/documents/import");
  await expect(page).toHaveURL(/\/overview$/);
  expect((await page.request.get("/documents/import/template")).url()).toMatch(/\/overview$/);
});
