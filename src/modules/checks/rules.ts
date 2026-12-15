/**
 * Kontrollernas regler, som rena funktioner: hur ofta, nästa datum, svaren och det som skickas in.
 * Hämtat från förskoleappen och kök-appen.
 */
import { z } from "zod";
import { addMonths, dateStatus, fromIso, isIsoDate, toIso, type DateStatus } from "@/core/dates";
import { fmt } from "@/core/i18n";
import type { CheckMessages } from "./messages";

/** Hur ofta en kontroll görs: dagar (d), veckor (w) eller månader (m). */
export const INTERVALS = ["d1", "w1", "w2", "m1", "m3", "m6", "m12"] as const;
export type Interval = (typeof INTERVALS)[number];

export const MAX_ITEMS = 60;
/** En bild per brist, förminskad i mobilen. */
export const PHOTO_MAX_SIDE = 1200;

export function intervalLabel(interval: string, m: CheckMessages): string {
  const labels: Record<Interval, string> = { d1: m.everyDay, w1: m.everyWeek, w2: m.every2Weeks, m1: m.everyMonth, m3: m.everyQuarter, m6: m.everyHalfYear, m12: m.everyYear };
  return labels[interval as Interval] ?? interval;
}

/** Nästa gång: dagen då kontrollen gjordes plus intervallet. */
export function nextDate(doneIso: string, interval: string): string {
  const n = Number(interval.slice(1)) || 1;
  if (interval.startsWith("d")) return toIso(new Date(fromIso(doneIso).getTime() + n * 86_400_000));
  if (interval.startsWith("w")) return toIso(new Date(fromIso(doneIso).getTime() + n * 7 * 86_400_000));
  return addMonths(doneIso, n);
}

export type CheckStatus = DateStatus & { tone: "danger" | "brand" | "neutral"; label: string };

/** En kontroll som görs varje dag. */
export function isDaily(interval: string): boolean {
  return interval.startsWith("d");
}

/**
 * Läget för en checklista: försenad, snart (inom varningstiden) eller planerad. Alltid med ett ord. En
 * kontroll som görs varje dag blir aldrig försenad: den som missades i går ska göras i dag. Appen vet inte
 * vilka dagar ett företag har stängt, och en missad dag ska inte larma.
 */
export function checkStatus(nextIso: string, today: string, warnDays: number, m: CheckMessages, interval = ""): CheckStatus {
  const s = dateStatus(isDaily(interval) && nextIso < today ? today : nextIso, today, warnDays);
  if (s.kind === "late") return { ...s, tone: "danger", label: m.statusLate };
  if (s.kind === "soon" || isDaily(interval)) return { ...s, kind: "soon", tone: "brand", label: s.days === 0 ? m.statusToday : s.days === 1 ? m.statusTomorrow : fmt(m.statusSoon, { n: s.days }) };
  return { ...s, tone: "neutral", label: m.statusPlanned };
}

/** Punkterna skrivs en per rad. Tomma rader och dubbletter tas bort. */
export function parseItems(text: string): string[] {
  const seen = new Set<string>();
  return text.split(/\r?\n/).map((l) => l.trim().replace(/\s+/g, " ")).filter((l) => l && !seen.has(l.toLowerCase()) && seen.add(l.toLowerCase()));
}

/** Det som skickas in om en checklista. Felen är nycklar till modulens texter. */
export const checklistSchema = z.object({
  name: z.string().trim().min(1, "errName").max(120, "errName"),
  note: z.string().trim().max(1000).default(""),
  interval: z.enum(INTERVALS, "errInterval"),
  nextAt: z.string().trim().refine(isIsoDate, "errNext"),
  ownerId: z.string().max(40).default(""),
  placeId: z.string().max(40).default(""),
  viaQr: z.string().optional().transform((v) => v === "1"),
  items: z.string().max(20_000).transform(parseItems).refine((l) => l.length >= 1, "errItems").refine((l) => l.length <= MAX_ITEMS && l.every((t) => t.length <= 200), "errItemsMany"),
});

export const ANSWERS = ["ok", "issue", "na"] as const;
export type Answer = (typeof ANSWERS)[number];

/** En rad i protokollet: punkten som den löd, svaret, en anteckning och vad en brist blev. */
export type Result = { text: string; result: Answer; note: string; issue?: { kind: string; id: string; label: string } };

const resultSchema = z.object({
  text: z.string(),
  result: z.enum(ANSWERS),
  note: z.string().default(""),
  issue: z.object({ kind: z.string(), id: z.string(), label: z.string() }).optional(),
});

/** Protokollets rader ur databasen. Går de inte att läsa blir listan tom. */
export function readResults(json: unknown): Result[] {
  const parsed = z.array(resultSchema).safeParse(json);
  return parsed.success ? parsed.data : [];
}

/**
 * Svaren från formuläret. Punkterna kommer från checklistan i databasen, aldrig från webbläsaren: för
 * punkt nummer i läses fältet a<i> (svaret) och n<i> (anteckningen). Alla punkter ska ha ett svar.
 */
export function readAnswers(items: string[], form: FormData): { results: Result[] } | { missing: number } {
  const results: Result[] = [];
  let missing = 0;
  items.forEach((text, i) => {
    const a = String(form.get(`a${i}`) ?? "");
    if (!(ANSWERS as readonly string[]).includes(a)) return void missing++;
    // En anteckning sparas bara på en brist: det är den som följs upp.
    results.push({ text, result: a as Answer, note: a === "issue" ? String(form.get(`n${i}`) ?? "").trim().slice(0, 1000) : "" });
  });
  return missing ? { missing } : { results };
}

export function summary(results: Result[]): { ok: number; issue: number; na: number } {
  const of = (a: Answer) => results.filter((r) => r.result === a).length;
  return { ok: of("ok"), issue: of("issue"), na: of("na") };
}

/** Protokollet i en rad: "4 OK, 1 brist, 0 gäller inte". */
export function resultText(results: Result[], m: CheckMessages): string {
  const n = summary(results);
  return fmt(m.resultLine, { ok: n.ok, issues: n.issue === 1 ? m.issuesOne : fmt(m.issuesMany, { n: n.issue }), na: n.na });
}

type ErrorKey = Extract<keyof CheckMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: CheckMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errName;
}
