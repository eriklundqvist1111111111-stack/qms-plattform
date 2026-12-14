/**
 * Läsa in dokument från Excel (docs/excel.md): reglerna som rena funktioner. Raderna tolkas och
 * kontrolleras här. Vad som redan finns i registret, och vilka områden, typer och ägare som finns,
 * avgörs sedan mot databasen (import-store.ts).
 */
import { z } from "zod";
import { isIsoDate, toIso } from "@/core/dates";
import type { Cell } from "@/core/excel";
import { fmt } from "@/core/i18n";
import type { DocMessages } from "./messages";
import { VALIDITY_MONTHS } from "./rules";

export const IMPORT_MAX_ROWS = 500;
export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;

export type ImportField = "code" | "title" | "area" | "type" | "version" | "signedAt" | "validMonths" | "owner" | "location";

/** Rubrikerna som känns igen, på svenska och engelska. Jämförs utan stora bokstäver, mellanslag och skiljetecken. */
const HEADERS: Record<ImportField, string[]> = {
  code: ["ID-nummer", "ID", "ID nr", "Dokument-ID", "Dokumentnummer", "Dok.nr", "Nummer", "Nr", "ID number", "Document ID", "Document number", "Doc no", "Number", "No"],
  title: ["Titel", "Dokument", "Dokumentnamn", "Namn", "Rubrik", "Benämning", "Title", "Document", "Document name", "Name"],
  area: ["Område", "Process", "Avdelning", "Area", "Department"],
  type: ["Typ", "Dokumenttyp", "Type", "Document type"],
  version: ["Version", "Utgåva", "Revision", "Rev", "Issue", "Edition"],
  signedAt: ["Signerad", "Signerat", "Signerat datum", "Godkänd", "Godkänt datum", "Fastställd", "Gäller från", "Datum", "Signed", "Signed date", "Approved", "Approved date", "Valid from", "Date"],
  validMonths: ["Gäller i (månader)", "Gäller i", "Giltighetstid", "Giltighet", "Månader", "Valid for (months)", "Valid for", "Validity", "Months"],
  owner: ["Ägare", "Dokumentägare", "Ansvarig", "Owner", "Document owner", "Responsible"],
  location: ["Var filen finns", "Plats", "Sökväg", "Mapp", "Länk", "Where the file is", "Where the file is kept", "Location", "Path", "Folder", "Link"],
};

/** Utan dem går raden inte att läsa in. */
const REQUIRED: ImportField[] = ["code", "title", "signedAt"];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9åäö]/g, "");
const LOOKUP = new Map<string, ImportField>(Object.entries(HEADERS).flatMap(([field, names]) => names.map((n) => [norm(n), field as ImportField])));

export type HeaderMap = { columns: Partial<Record<ImportField, number>>; unknown: string[]; missing: ImportField[] };

/** Vilken kolumn som är vad. Okända kolumner hoppas över; saknas en som krävs går filen inte att läsa in. */
export function mapHeaders(header: Cell[]): HeaderMap {
  const columns: Partial<Record<ImportField, number>> = {};
  const unknown: string[] = [];
  header.forEach((cell, i) => {
    const text = cell === null ? "" : String(cell).trim();
    if (!text) return;
    const field = LOOKUP.get(norm(text));
    if (field && columns[field] === undefined) columns[field] = i;
    else unknown.push(text);
  });
  return { columns, unknown, missing: REQUIRED.filter((f) => columns[f] === undefined) };
}

/** Rubriken som mallen och utmatningen använder för ett fält, så att det som tas ut går att läsa in igen. */
export function fieldTitle(field: ImportField, m: DocMessages): string {
  const titles: Record<ImportField, string> = { code: m.code, title: m.docTitle, area: m.area, type: m.type, version: m.version, signedAt: m.signedAt, validMonths: m.validMonthsHeader, owner: m.owner, location: m.location };
  return titles[field];
}

export const TEMPLATE_FIELDS: ImportField[] = ["code", "title", "area", "type", "version", "signedAt", "validMonths", "owner", "location"];

/** En rad som går att läsa in. Område, typ och ägare är fortfarande text: de slås upp mot databasen sedan. */
export const importRowSchema = z.object({
  line: z.number().int().min(2).max(IMPORT_MAX_ROWS + 1),
  code: z.string().trim().min(1).max(40).transform((s) => s.toUpperCase()),
  title: z.string().trim().min(1).max(200),
  area: z.string().trim().min(1).max(80),
  type: z.string().trim().min(1).max(80),
  version: z.string().trim().min(1).max(20),
  signedAt: z.string().refine(isIsoDate),
  validMonths: z.number().int().refine((n) => (VALIDITY_MONTHS as readonly number[]).includes(n)),
  owner: z.string().trim().max(200),
  location: z.string().trim().max(300),
});

export type ImportRow = z.infer<typeof importRowSchema>;
export type RowError = { line: number; label: string; text: string };
export type ParseResult = { fileError: string } | { rows: ImportRow[]; errors: RowError[]; unknown: string[] };

const text = (c: Cell | undefined): string => {
  if (c === null || c === undefined) return "";
  if (c instanceof Date) return toIso(c);
  // Ett tal som 3 eller 1.2 (versionen, ID-numret) ska läsas som det står.
  return String(c).trim();
};

/** Datum från en cell: ett riktigt datum i Excel, eller text som ÅÅÅÅ-MM-DD. */
function dateOf(c: Cell | undefined): string | null {
  if (c instanceof Date) return Number.isNaN(c.getTime()) ? null : toIso(c);
  if (typeof c !== "string") return null;
  const s = c.trim().slice(0, 10).replace(/[/.]/g, "-");
  return isIsoDate(s) ? s : null;
}

/** Giltighetstiden i månader: 12, "12", "12 månader", "1 år" eller "2 years". Tomt ger 12. */
function monthsOf(c: Cell | undefined): number | null {
  if (c === null || c === undefined || c === "") return 12;
  if (typeof c === "number") return c;
  if (typeof c !== "string") return null;
  const hit = /^(\d+)\s*([a-zåäö]*)/.exec(c.trim().toLowerCase());
  if (!hit) return null;
  const n = Number(hit[1]);
  return /^(år|year|years|y)$/.test(hit[2] ?? "") ? n * 12 : n;
}

/**
 * Tolkar bladet. Första raden är rubriker. Tomma rader hoppas över. En rad med fel läses inte in, men
 * de andra gör det. Saknas område eller typ läggs dokumentet under "Övrigt".
 */
export function parseSheet(cells: Cell[][], m: DocMessages): ParseResult {
  const header = cells[0];
  if (!header || header.every((c) => c === null || String(c).trim() === "")) return { fileError: m.errEmptyFile };
  const { columns, unknown, missing } = mapHeaders(header);
  if (missing[0]) return { fileError: fmt(m.errNoHeader, { name: fieldTitle(missing[0], m) }) };
  const body = cells.slice(1).map((row, i) => ({ row, line: i + 2 })).filter(({ row }) => row.some((c) => c !== null && String(c).trim() !== ""));
  if (body.length === 0) return { fileError: m.errEmptyFile };
  if (body.length > IMPORT_MAX_ROWS) return { fileError: fmt(m.errTooMany, { max: IMPORT_MAX_ROWS }) };

  const rows: ImportRow[] = [];
  const errors: RowError[] = [];
  const seen = new Set<string>();
  const at = (row: Cell[], f: ImportField) => (columns[f] === undefined ? undefined : row[columns[f]!]);
  for (const { row, line } of body) {
    const code = text(at(row, "code")).toUpperCase();
    const title = text(at(row, "title"));
    const label = code || title || fmt(m.previewLine, { n: line });
    const fail = (message: string) => errors.push({ line, label, text: message });
    if (!code) { fail(m.rowErrCode); continue; }
    if (!title) { fail(m.rowErrTitle); continue; }
    if (seen.has(code)) { fail(m.rowErrDup); continue; }
    const signedAt = dateOf(at(row, "signedAt"));
    if (!signedAt) { fail(m.rowErrDate); continue; }
    const validMonths = monthsOf(at(row, "validMonths"));
    if (validMonths === null || !(VALIDITY_MONTHS as readonly number[]).includes(validMonths)) { fail(m.rowErrValid); continue; }
    const parsed = importRowSchema.safeParse({
      line, code, title, signedAt, validMonths,
      area: text(at(row, "area")) || m.importOther,
      type: text(at(row, "type")) || m.importOther,
      version: text(at(row, "version")) || "1",
      owner: text(at(row, "owner")),
      location: text(at(row, "location")),
    });
    if (!parsed.success) { fail(m.rowErrLong); continue; }
    seen.add(code);
    rows.push(parsed.data);
  }
  return { rows, errors, unknown };
}
