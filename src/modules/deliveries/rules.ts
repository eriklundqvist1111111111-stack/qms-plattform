/**
 * Leveransernas regler, som rena funktioner: vad som skickas in, när en leverans får en anmärkning, och hur
 * den skrivs.
 */
import { z } from "zod";
import { fmt, type Lang } from "@/core/i18n";
import { formatValue, lowerFirst, parseValue, valueText, withinLimits, type Limits } from "@/core/numbers";
import type { DeliveriesContent } from "./content";
import type { DeliveriesMessages } from "./messages";

export const SOURCE = "deliveries";
/** Via QR-koden tas högst så här många leveranser emot per enhet på tio minuter. */
export const QR_MAX_PER_10_MIN = 20;
/** Listan, utskriften och underlaget gäller så här många dagar bakåt. */
export const LIST_DAYS = 30;
/** Så här många leverantörer föreslås i formuläret. */
export const SUGGESTIONS = 30;

export const OUTCOMES = ["all", "part", "none"] as const;
export type Outcome = (typeof OUTCOMES)[number];

/** Ett mätvärde som det sparas: med namnet och gränsen som gällde. */
export type SavedReading = { key: string; label: string; value: number; measure: string; min: number | null; max: number | null; ok: boolean };
/** En fråga som den sparas: med texten som stod. */
export type SavedCheck = { key: string; text: string; ok: boolean };

export type DeliveryInput = { supplier: string; what: string; readings: SavedReading[]; checks: SavedCheck[]; outcome: Outcome; note: string };

export function outcomeLabel(o: string, m: DeliveriesMessages): string {
  return o === "part" ? m.outPart : o === "none" ? m.outNone : m.outAll;
}

/** Gränsen i ord: "Högst 8 °C", "Minst 60 °C" eller "Mellan 2 och 8 °C". */
export function limitText(l: Limits, measure: string, m: DeliveriesMessages, lang: Lang): string {
  const v = (n: number) => valueText(n, measure, lang);
  if (l.min !== null && l.max !== null) return fmt(m.limitBetween, { min: formatValue(l.min, lang), max: v(l.max) });
  if (l.max !== null) return fmt(m.limitMax, { max: v(l.max) });
  return l.min !== null ? fmt(m.limitMin, { min: v(l.min) }) : "";
}

/** Utan anmärkning: alla värden inom gränsen, ja på alla frågor, och allt togs emot. */
export function isOk(d: Pick<DeliveryInput, "readings" | "checks" | "outcome">): boolean {
  return d.readings.every((r) => r.ok) && d.checks.every((c) => c.ok) && d.outcome === "all";
}

/** Det som inte stämde, som korta texter. Tom lista: utan anmärkning. */
export function problems(d: Pick<DeliveryInput, "readings" | "checks" | "outcome">, m: DeliveriesMessages, lang: Lang): string[] {
  const out: string[] = [];
  for (const r of d.readings) if (!r.ok) out.push(fmt(m.probReading, { label: r.label, value: valueText(r.value, r.measure, lang), limit: lowerFirst(limitText(r, r.measure, m, lang)) }));
  for (const c of d.checks) if (!c.ok) out.push(fmt(m.probCheck, { text: c.text }));
  if (d.outcome !== "all") out.push(outcomeLabel(d.outcome, m));
  return out;
}

/** Texten i avvikelsen (eller åtgärden) som en leverans med anmärkning blir. */
export function issueText(d: DeliveryInput, m: DeliveriesMessages, lang: Lang): string {
  const parts = [fmt(m.issueText, { supplier: d.supplier, problems: problems(d, m, lang).join(". ") })];
  if (d.what) parts.push(fmt(m.issueWhat, { what: d.what.replace(/[.\s]+$/, "") }));
  if (d.note) parts.push(/[.!?]$/.test(d.note) ? d.note : `${d.note}.`);
  return parts.join(" ").slice(0, 1500);
}

/** Mätvärdena på en rad: "Kylvaror 4 °C · Frysvaror −18 °C". */
export function readingsLine(readings: SavedReading[], lang: Lang): string {
  return readings.map((r) => `${r.label} ${valueText(r.value, r.measure, lang)}`).join(" · ");
}

const head = z.object({
  supplier: z.string().trim().min(2, "errSupplier").max(100, "errSupplier"),
  what: z.string().trim().max(200, "errWhat").default(""),
  outcome: z.enum(OUTCOMES, "errOutcome"),
  note: z.string().trim().max(500, "errNote").default(""),
});

type ErrorKey = "errSupplier" | "errWhat" | "errOutcome" | "errNote" | "errValue" | "errCheck";

/**
 * Leveransen från formuläret. Vad som mäts och frågas kommer från innehållet, aldrig från webbläsaren: för
 * varje mätvärde läses fältet r_<nyckel> (tomt = inga sådana varor) och för varje fråga c_<nyckel> ("yes"
 * eller "no"). Alla frågor ska besvaras.
 */
export function readDelivery(content: DeliveriesContent, form: FormData, lang: Lang): { input: DeliveryInput } | { error: ErrorKey } {
  const str = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };
  const parsed = head.safeParse({ supplier: str("supplier"), what: str("what"), outcome: str("outcome"), note: str("note") });
  // Fälten kontrolleras uppifrån och ner, som de står i formuläret: leverantören, värdena, frågorna och sist valet.
  const firstHead = parsed.success ? null : (parsed.error.issues[0]?.message as ErrorKey);
  if (firstHead === "errSupplier" || firstHead === "errWhat") return { error: firstHead };
  const readings: SavedReading[] = [];
  for (const r of content.readings) {
    const raw = str(`r_${r.key}`).trim();
    if (raw === "") continue;
    const value = parseValue(raw);
    if (value === null) return { error: "errValue" };
    const limits = { min: r.min ?? null, max: r.max ?? null };
    readings.push({ key: r.key, label: r.label[lang], value, measure: r.measure, ...limits, ok: withinLimits(value, limits) });
  }
  const checks: SavedCheck[] = [];
  for (const c of content.checks) {
    const answer = str(`c_${c.key}`);
    if (answer !== "yes" && answer !== "no") return { error: "errCheck" };
    checks.push({ key: c.key, text: c.text[lang], ok: answer === "yes" });
  }
  if (!parsed.success) return { error: firstHead ?? "errOutcome" };
  return { input: { ...parsed.data, readings, checks } };
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Mätvärdena ur databasen (ett fält med JSON), lästa försiktigt. */
export function savedReadings(json: unknown): SavedReading[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((row) => {
    const r = obj(row);
    const value = num(r.value);
    return value === null ? [] : [{ key: String(r.key ?? ""), label: String(r.label ?? ""), value, measure: String(r.measure ?? ""), min: num(r.min), max: num(r.max), ok: r.ok === true }];
  });
}

/** Frågorna ur databasen, lästa försiktigt. */
export function savedChecks(json: unknown): SavedCheck[] {
  if (!Array.isArray(json)) return [];
  return json.map((row) => {
    const c = obj(row);
    return { key: String(c.key ?? ""), text: String(c.text ?? ""), ok: c.ok === true };
  });
}

const same = (a: string, b: string) => a.trim().toLocaleLowerCase("sv-SE") === b.trim().toLocaleLowerCase("sv-SE");

/** Förslag på leverantörer: i den ordning de kommer, utan dubbletter (oavsett stora och små bokstäver). */
export function supplierSuggestions(names: string[], max = SUGGESTIONS): string[] {
  const out: string[] = [];
  for (const n of names) {
    const name = n.trim();
    if (!name || out.some((x) => same(x, name))) continue;
    out.push(name);
    if (out.length >= max) break;
  }
  return out;
}

/** Den i en annan moduls lista (leverantörsregistret) som har samma namn, oavsett stora och små bokstäver. */
export function matchSubject<T extends { id: string; name: string }>(name: string, items: T[]): T | null {
  return items.find((i) => same(i.name, name)) ?? null;
}

/** Hur många av raderna som är från det senaste året, och hur många av dem som har en anmärkning. */
export function countBad(rows: { ok: boolean }[]): { n: number; bad: number } {
  return { n: rows.length, bad: rows.filter((r) => !r.ok).length };
}
