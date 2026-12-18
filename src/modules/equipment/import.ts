/**
 * Läsa in historik från Excel (docs/utrustning.md, docs/excel.md): reglerna som rena funktioner. Varje rad är
 * ett tillfälle som redan är gjort, t.ex. en kalibrering, och säger vilken utrustning det gäller. Utrustning och
 * det som görs regelbundet läggs upp av inläsningen om de inte finns. Vad som redan finns avgörs mot databasen
 * (import-store.ts).
 */
import { z } from "zod";
import { daysBetween, isIsoDate, toIso } from "@/core/dates";
import type { Cell } from "@/core/excel";
import { fmt } from "@/core/i18n";
import type { EquipmentMessages } from "./messages";
import { addInterval, EVERY, EVERY_MAX, RESULTS, type Every } from "./rules";

export const IMPORT_MAX_ROWS = 1000;
export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;

export type ImportField = "equipment" | "tag" | "maker" | "model" | "serial" | "check" | "interval" | "doneAt" | "result" | "nextAt" | "by" | "note" | "location";

/** Rubrikerna som känns igen, på svenska och engelska. Jämförs utan stora bokstäver, mellanslag och skiljetecken. */
const HEADERS: Record<ImportField, string[]> = {
  equipment: ["Utrustning", "Instrument", "Namn", "Utrustningens namn", "Equipment", "Equipment name", "Instrument name", "Name"],
  tag: ["Märkning", "Marking", "ID", "ID-nummer", "Instrument-ID", "Utrustnings-ID", "Tag", "Gage ID", "Gauge ID", "Equipment ID", "ID number"],
  maker: ["Tillverkare", "Fabrikat", "Manufacturer", "Make"],
  model: ["Modell", "Model"],
  serial: ["Serienummer", "Serienr", "S/N", "SN", "Serial number", "Serial no", "Serial"],
  check: ["Vad", "Aktivitet", "Görs regelbundet", "Typ", "Kontroll", "What", "Activity", "Type", "Check"],
  interval: ["Hur ofta", "Intervall", "How often", "Interval", "Frequency"],
  doneAt: ["Dag", "Datum", "Gjord", "Utförd", "Kalibreringsdatum", "Day", "Date", "Done", "Calibration date", "Date performed"],
  result: ["Resultat", "Result", "Status"],
  nextAt: ["Nästa gång", "Nästa", "Nästa datum", "Next time", "Next due", "Next due date", "Due date"],
  by: ["Utförd av", "Gjord av", "Registrerad av", "Tekniker", "Performed by", "Done by", "Registered by", "Technician"],
  note: ["Anteckning", "Anteckningar", "Kommentar", "Note", "Notes", "Comment", "Comments"],
  location: ["Protokoll", "Var protokollet finns", "Intyg", "Certifikat", "Record", "Certificate", "Certificate #", "Certificate number"],
};

/** Utan dem går raden inte att läsa in. */
const REQUIRED: ImportField[] = ["equipment", "doneAt"];
export const TEMPLATE_FIELDS: ImportField[] = ["equipment", "tag", "maker", "model", "serial", "check", "interval", "doneAt", "result", "nextAt", "by", "note", "location"];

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

/** Rubriken som mallen använder för ett fält. */
export function fieldTitle(field: ImportField, m: EquipmentMessages): string {
  const titles: Record<ImportField, string> = {
    equipment: m.imEquipment, tag: m.fieldTag, maker: m.fieldMaker, model: m.fieldModel, serial: m.fieldSerial, check: m.imCheck, interval: m.fieldMonths,
    doneAt: m.fieldDoneAt, result: m.fieldResult, nextAt: m.fieldNextAt, by: m.imBy, note: m.fieldNote, location: m.fieldLocation,
  };
  return titles[field];
}

/** En rad som går att läsa in: ett tillfälle, med utrustningen och det som gjordes som text. */
export const importRowSchema = z.object({
  line: z.number().int().min(2).max(IMPORT_MAX_ROWS + 1),
  equipment: z.string().trim().min(2).max(120),
  tag: z.string().trim().max(40),
  maker: z.string().trim().max(80),
  model: z.string().trim().max(80),
  serial: z.string().trim().max(80),
  check: z.string().trim().min(2).max(80),
  count: z.number().int().min(1),
  every: z.enum(EVERY),
  doneAt: z.string().refine(isIsoDate),
  result: z.enum(RESULTS),
  nextAt: z.string().refine((v) => v === "" || isIsoDate(v)),
  by: z.string().trim().max(120),
  note: z.string().trim().max(1000),
  location: z.string().trim().max(300),
}).refine((r) => r.count <= EVERY_MAX[r.every] && (r.nextAt === "" || r.nextAt > r.doneAt));

export type ImportRow = z.infer<typeof importRowSchema>;
export type RowError = { line: number; label: string; text: string };
export type ParseResult = { fileError: string } | { rows: ImportRow[]; errors: RowError[]; unknown: string[] };

const text = (c: Cell | undefined): string => {
  if (c === null || c === undefined) return "";
  if (c instanceof Date) return toIso(c);
  return String(c).trim();
};

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, maj: 5, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dec: 12 };

/**
 * Datum från en cell: ett riktigt datum i Excel, text som ÅÅÅÅ-MM-DD, eller dag, månad och år med månadens
 * namn (14/Oct/2026, 14 okt 2026). Ett datum med bara siffror i annan ordning läses inte: 03/04/2026 kan
 * betyda två olika dagar.
 */
export function dateOf(c: Cell | undefined): string | null {
  if (c instanceof Date) return Number.isNaN(c.getTime()) ? null : toIso(c);
  if (typeof c !== "string") return null;
  const s = c.trim();
  const iso = s.slice(0, 10).replace(/[/.]/g, "-");
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return isIsoDate(iso) ? iso : null;
  const named = /^(\d{1,2})[\s/.-]+([a-zåäö]{3})[a-zåäö]*\.?[\s/.-]+(\d{4})$/i.exec(s);
  const month = named ? MONTHS[named[2]!.toLowerCase()] : undefined;
  if (!named || !month) return null;
  const out = `${named[3]}-${String(month).padStart(2, "0")}-${named[1]!.padStart(2, "0")}`;
  return isIsoDate(out) ? out : null;
}

/** Resultatet: tomt räknas som godkänt. Okänt ord ger null. */
export function resultOf(c: Cell | undefined): "ok" | "failed" | null {
  const s = norm(text(c));
  if (s === "" || ["ok", "godkänd", "godkänt", "pass", "passed", "approved", "ja", "yes", "ua"].includes(s)) return "ok";
  if (["underkänd", "underkänt", "fail", "failed", "rejected", "nej", "no", "ejgodkänd"].includes(s)) return "failed";
  return null;
}

/** Intervallet: 12, "12", "10 dagar", "2 veckor", "3 månader", "1 år", "every 10 days". Tomt ger null. */
export function intervalOf(c: Cell | undefined): { count: number; every: Every } | "bad" | null {
  if (c === null || c === undefined || c === "") return null;
  const s = typeof c === "number" ? String(c) : typeof c === "string" ? c.trim().toLowerCase() : "?";
  if (s === "") return null;
  const hit = /(\d+)\s*(?::e\s*)?([a-zåäö]*)/.exec(s);
  if (!hit) return "bad";
  const n = Number(hit[1]);
  const word = hit[2] ?? "";
  const unit: { count: number; every: Every } | null =
    word === "" || /^(mån|month|m$)/.test(word) ? { count: n, every: "month" }
    : /^(dag|day|d$)/.test(word) ? { count: n, every: "day" }
    : /^(veck|week|v$|w$)/.test(word) ? { count: n, every: "week" }
    : /^(år|year|y$)/.test(word) ? { count: n * 12, every: "month" }
    : null;
  return unit && unit.count >= 1 && unit.count <= EVERY_MAX[unit.every] ? unit : "bad";
}

/**
 * Intervallet när filen inte säger det: avståndet mellan dagen och nästa gång, i hela månader när det stämmer
 * på dagen, annars i dagar. Utan nästa gång: tolv månader.
 */
export function guessInterval(doneAt: string, nextAt: string): { count: number; every: Every } {
  if (!nextAt) return { count: 12, every: "month" };
  for (let n = 1; n <= EVERY_MAX.month; n++) if (addInterval(doneAt, n, "month") === nextAt) return { count: n, every: "month" };
  const days = daysBetween(doneAt, nextAt);
  return days >= 1 && days <= EVERY_MAX.day ? { count: days, every: "day" } : { count: 12, every: "month" };
}

/** Nyckeln för en utrustning och för det som görs med den: namnet och märkningen, utan stora bokstäver. */
export const equipmentKey = (r: { equipment: string; tag: string }) => `${r.equipment.trim().toLowerCase()}|${r.tag.trim().toLowerCase()}`;
export const checkKey = (r: { equipment: string; tag: string; check: string }) => `${equipmentKey(r)}|${r.check.trim().toLowerCase()}`;
export const recordKey = (r: { equipment: string; tag: string; check: string; doneAt: string }) => `${checkKey(r)}|${r.doneAt}`;

/**
 * Tolkar bladet. Första raden är rubriker. Tomma rader hoppas över. En rad med fel läses inte in, men de andra
 * gör det. Står det inte vad som gjordes blir det `m.imDefaultCheck` (Kalibrering).
 */
export function parseSheet(cells: Cell[][], m: EquipmentMessages, today: string): ParseResult {
  const header = cells[0];
  if (!header || header.every((c) => c === null || String(c).trim() === "")) return { fileError: m.imErrEmpty };
  const { columns, unknown, missing } = mapHeaders(header);
  if (missing[0]) return { fileError: fmt(m.imErrNoHeader, { name: fieldTitle(missing[0], m) }) };
  const body = cells.slice(1).map((row, i) => ({ row, line: i + 2 })).filter(({ row }) => row.some((c) => c !== null && String(c).trim() !== ""));
  if (body.length === 0) return { fileError: m.imErrEmpty };
  if (body.length > IMPORT_MAX_ROWS) return { fileError: fmt(m.imErrTooMany, { max: IMPORT_MAX_ROWS }) };

  const rows: ImportRow[] = [];
  const errors: RowError[] = [];
  const seen = new Set<string>();
  const at = (row: Cell[], f: ImportField) => (columns[f] === undefined ? undefined : row[columns[f]!]);
  for (const { row, line } of body) {
    const equipment = text(at(row, "equipment"));
    const tag = text(at(row, "tag"));
    const label = equipment ? (tag ? `${equipment} (${tag})` : equipment) : fmt(m.imLine, { n: line });
    const fail = (message: string) => errors.push({ line, label, text: message });
    if (equipment.length < 2) { fail(m.imRowName); continue; }
    const doneAt = dateOf(at(row, "doneAt"));
    if (!doneAt) { fail(m.imRowDate); continue; }
    if (doneAt > today) { fail(m.imRowFuture); continue; }
    const result = resultOf(at(row, "result"));
    if (!result) { fail(m.imRowResult); continue; }
    const nextCell = at(row, "nextAt");
    const nextAt = text(nextCell) === "" ? "" : dateOf(nextCell);
    if (nextAt === null || (nextAt !== "" && nextAt <= doneAt)) { fail(m.imRowNext); continue; }
    const given = intervalOf(at(row, "interval"));
    if (given === "bad") { fail(m.imRowInterval); continue; }
    const interval = given ?? guessInterval(doneAt, nextAt);
    const parsed = importRowSchema.safeParse({
      line, equipment, tag, doneAt, result, count: interval.count, every: interval.every,
      // Efter ett underkännande finns ingen nästa gång.
      nextAt: result === "failed" ? "" : nextAt,
      maker: text(at(row, "maker")), model: text(at(row, "model")), serial: text(at(row, "serial")),
      check: text(at(row, "check")) || m.imDefaultCheck,
      by: text(at(row, "by")), note: text(at(row, "note")), location: text(at(row, "location")),
    });
    if (!parsed.success) { fail(m.imRowLong); continue; }
    const key = recordKey(parsed.data);
    if (seen.has(key)) { fail(m.imRowDup); continue; }
    seen.add(key);
    rows.push(parsed.data);
  }
  return { rows, errors, unknown };
}
