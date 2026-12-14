import { describe, expect, it } from "vitest";
import { readFirstSheet, writeSheet, type Cell } from "../../../core/excel";
import { fieldTitle, IMPORT_MAX_ROWS, mapHeaders, parseSheet, TEMPLATE_FIELDS } from "../import";
import { messages } from "../messages";

const m = messages.sv;
const HEAD = ["ID-nummer", "Titel", "Område", "Typ", "Version", "Signerad", "Gäller i (månader)", "Ägare", "Var filen finns"];
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const ok = (cells: Cell[][]) => {
  const r = parseSheet(cells, m);
  if ("fileError" in r) throw new Error(r.fileError);
  return r;
};

describe("rubrikerna", () => {
  it("känns igen på svenska och engelska, oavsett ordning, stora bokstäver och skiljetecken", () => {
    expect(mapHeaders(["Titel", "ID-NUMMER", " signerad "]).columns).toEqual({ title: 0, code: 1, signedAt: 2 });
    expect(mapHeaders(["Document ID", "Title", "Approved date", "Owner", "Rev."]).columns).toEqual({ code: 0, title: 1, signedAt: 2, owner: 3, version: 4 });
    expect(mapHeaders(["Dok.nr", "Dokumentnamn", "Datum", "Ansvarig"]).columns).toEqual({ code: 0, title: 1, signedAt: 2, owner: 3 });
  });

  it("okända kolumner hoppas över, och en som krävs får inte saknas", () => {
    const h = mapHeaders(["ID-nummer", "Titel", "Kommentar", null, "Granskas senast"]);
    expect(h.unknown).toEqual(["Kommentar", "Granskas senast"]);
    expect(h.missing).toEqual(["signedAt"]);
    expect(parseSheet([["ID-nummer", "Titel"], ["RUT-1", "Rutin"]], m)).toEqual({ fileError: "Hittar inte kolumnen Signerad. Första raden ska ha rubriker." });
  });

  it("mallens och utmatningens rubriker går att läsa in igen, på båda språken", () => {
    for (const lang of ["sv", "en"] as const) {
      const titles = TEMPLATE_FIELDS.map((f) => fieldTitle(f, messages[lang]));
      const h = mapHeaders([...titles, messages[lang].colReview, messages[lang].colStatus]);
      expect(Object.keys(h.columns).sort(), lang).toEqual([...TEMPLATE_FIELDS].sort());
      expect(h.missing).toEqual([]);
      expect(h.unknown).toEqual([messages[lang].colReview, messages[lang].colStatus]);
    }
  });
});

describe("raderna", () => {
  it("en hel rad läses som den står, med datum från Excel", () => {
    const r = ok([HEAD, ["rut-012", " Kalibrering av mätverktyg ", "Kvalitet", "Rutin", 3, day("2026-01-15"), 24, "anna@example.se", "Kvalitet / Rutiner"]]);
    expect(r.errors).toEqual([]);
    expect(r.rows).toEqual([
      { line: 2, code: "RUT-012", title: "Kalibrering av mätverktyg", area: "Kvalitet", type: "Rutin", version: "3", signedAt: "2026-01-15", validMonths: 24, owner: "anna@example.se", location: "Kvalitet / Rutiner" },
    ]);
  });

  it("det som saknas får förval: Övrigt, version 1 och 12 månader", () => {
    const r = ok([["Nr", "Namn", "Datum"], [7, "Egenkontroll", "2025-03-01"]]);
    expect(r.rows[0]).toMatchObject({ code: "7", title: "Egenkontroll", area: "Övrigt", type: "Övrigt", version: "1", signedAt: "2025-03-01", validMonths: 12, owner: "", location: "" });
  });

  it("giltighetstiden går att skriva i månader eller år", () => {
    const r = ok([HEAD, ["A", "a", null, null, null, "2026-01-01", "24 månader"], ["B", "b", null, null, null, "2026-01-01", "2 år"], ["C", "c", null, null, null, "2026-01-01", "3 years"], ["D", "d", null, null, "1.2", "2026/01/01", "6"]]);
    expect(r.rows.map((x) => x.validMonths)).toEqual([24, 24, 36, 6]);
    expect(r.rows[3]).toMatchObject({ version: "1.2", signedAt: "2026-01-01" });
  });

  it("en rad med fel läses inte in, men de andra gör det", () => {
    const r = ok([
      HEAD,
      ["RUT-1", "Bra", null, null, null, day("2026-01-01")],
      [null, "Utan ID", null, null, null, day("2026-01-01")],
      ["RUT-3", null, null, null, null, day("2026-01-01")],
      ["RUT-4", "Fel datum", null, null, null, "förra året"],
      ["RUT-5", "Fel tid", null, null, null, day("2026-01-01"), 18],
      ["rut-1", "Samma igen", null, null, null, day("2026-01-01")],
      [null, null, "  ", null],
      ["RUT-8", "T".repeat(201), null, null, null, day("2026-01-01")],
      ["RUT-9", "Också bra", null, null, null, 45000],
    ]);
    expect(r.rows.map((x) => x.code)).toEqual(["RUT-1"]);
    expect(r.errors).toEqual([
      { line: 3, label: "Utan ID", text: "ID-nummer saknas." },
      { line: 4, label: "RUT-3", text: "Titel saknas." },
      { line: 5, label: "RUT-4", text: "Datumet i Signerad går inte att läsa. Skriv ÅÅÅÅ-MM-DD." },
      { line: 6, label: "RUT-5", text: "Giltighetstiden ska vara 6, 12, 24, 36, 48 eller 60 månader." },
      { line: 7, label: "RUT-1", text: "ID-numret står på en tidigare rad." },
      { line: 9, label: "RUT-8", text: "Någon uppgift är för lång." },
      { line: 10, label: "RUT-9", text: "Datumet i Signerad går inte att läsa. Skriv ÅÅÅÅ-MM-DD." },
    ]);
  });

  it("en tom fil och en för lång fil stoppas helt", () => {
    expect(parseSheet([], m)).toEqual({ fileError: "Filen har inga rader under rubrikerna." });
    expect(parseSheet([HEAD], m)).toEqual({ fileError: "Filen har inga rader under rubrikerna." });
    const many = Array.from({ length: IMPORT_MAX_ROWS + 1 }, (_, i) => [`D-${i}`, "Titel", null, null, null, "2026-01-01"]);
    expect(parseSheet([HEAD, ...many], m)).toEqual({ fileError: "Filen har fler än 500 rader. Dela upp den i flera filer." });
    expect(ok([HEAD, ...many.slice(1)]).rows).toHaveLength(IMPORT_MAX_ROWS);
  });

  it("en riktig Excel-fil går hela vägen", async () => {
    const bytes = writeSheet("Dokument", HEAD.map((title) => ({ title })), [["POL-001", "Kvalitetspolicy", "Kvalitet", "Policy", "6", day("2026-01-15"), 12, "Anna Ek", "Ledning"]]);
    const r = ok(await readFirstSheet(bytes));
    expect(r.rows[0]).toMatchObject({ code: "POL-001", version: "6", signedAt: "2026-01-15", validMonths: 12, owner: "Anna Ek" });
  });
});
