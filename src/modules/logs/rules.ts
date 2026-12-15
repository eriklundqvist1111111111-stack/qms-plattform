/**
 * Loggarnas regler, som rena funktioner: hur ett värde skrivs och läses, gränserna, när det är dags att
 * mäta igen, och vad som skickas in.
 */
import { z } from "zod";
import { addMonths, daysBetween, todayIso } from "@/core/dates";
import { fmt, type Lang } from "@/core/i18n";
import { EVERY, type Every, type LogKind } from "./content";
import type { LogsMessages } from "./messages";

export const SOURCE = "logs";
/** Via QR-koden tas högst så här många mätvärden emot per enhet på tio minuter. */
export const QR_MAX_PER_10_MIN = 60;
/** Historiken på en mätpunkt visar så här många värden. */
export const HISTORY = 60;
/** Ett värde som sparades i mobilen utan täckning räknas från när det mättes, om det är högst så här gammalt. */
export const OFFLINE_MAX_DAYS = 3;
/** Utskriften visar så här många dagar bakåt. */
export const PRINT_DAYS = 30;

/**
 * När ett värde mättes, enligt mobilen. Tiden gäller om den går att läsa, inte ligger i framtiden och är
 * högst tre dygn gammal. Annars gäller nu.
 */
export function measuredTime(raw: string | null | undefined, now: Date): Date {
  const t = raw ? new Date(raw) : null;
  if (!t || Number.isNaN(t.getTime())) return now;
  if (t.getTime() > now.getTime()) return now;
  return now.getTime() - t.getTime() <= OFFLINE_MAX_DAYS * 86_400_000 ? t : now;
}

/** Id:t från mobilen för en omgång mätvärden. Null om det inte ser ut som ett id. */
export function clientIdOf(raw: unknown): string | null {
  return typeof raw === "string" && /^[A-Za-z0-9-]{8,64}$/.test(raw) ? raw : null;
}

/** Nyckeln för åtgärden när en mätpunkt är utanför gränsen: högst en öppen per mätpunkt. */
export function pointSourceKey(id: string): string {
  return `point:${id}`;
}

/**
 * Ett värde som det skrivs: med komma eller punkt, och med vanligt eller långt minustecken. Högst sex
 * siffror före och två efter kommat. Null om det inte är ett tal.
 */
export function parseValue(text: string): number | null {
  const t = text.trim().replace(/\s/g, "").replace(",", ".").replace(/^[−–]/, "-").replace(/^\+/, "");
  return /^-?\d{1,6}(\.\d{1,2})?$/.test(t) ? Number(t) : null;
}

/** Värdet som det visas: komma på svenska, och ett riktigt minustecken. */
export function formatValue(v: number, lang: Lang): string {
  const text = String(Math.round(v * 100) / 100);
  return (lang === "sv" ? text.replace(".", ",") : text).replace("-", "−");
}

export function valueText(v: number, measure: string, lang: Lang): string {
  return measure ? `${formatValue(v, lang)} ${measure}` : formatValue(v, lang);
}

type Limits = { min: number | null; max: number | null };

export function withinLimits(v: number, { min, max }: Limits): boolean {
  return (min === null || v >= min) && (max === null || v <= max);
}

/** Gränsen i ord: "Högst 8 °C", "Minst 60 °C", "Mellan 18 och 22 °C" eller "Ingen gräns". */
export function limitText(l: Limits, measure: string, m: LogsMessages, lang: Lang): string {
  const v = (n: number) => valueText(n, measure, lang);
  if (l.min !== null && l.max !== null) return fmt(m.limitBetween, { min: formatValue(l.min, lang), max: v(l.max) });
  if (l.max !== null) return fmt(m.limitMax, { max: v(l.max) });
  if (l.min !== null) return fmt(m.limitMin, { min: v(l.min) });
  return m.limitNone;
}

/** Samma text mitt i en mening: liten bokstav först, men enheten (t.ex. °C) som den är. */
export function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

export function everyLabel(every: string, m: LogsMessages): string {
  return every === "twice" ? m.everyTwice : every === "daily" ? m.everyDaily : every === "weekly" ? m.everyWeekly : every === "monthly" ? m.everyMonthly : m.everyNone;
}

/** Klockan i Sverige, som hel timme. */
function swedishHour(d: Date): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Stockholm", hour: "2-digit", hourCycle: "h23" }).format(d));
}

/** Två gånger om dagen betyder en mätning före klockan 14 och en efter. */
export const HALF_DAY_HOUR = 14;

/**
 * Är det dags att mäta? Två gånger om dagen: inget värde i den här halvan av dagen. Varje dag: inget i
 * dag. Varje vecka: sju dagar sedan senast. Varje månad: en månad sedan senast. Vid behov: aldrig.
 */
export function isDue(every: string, last: Date | null, now: Date): boolean {
  if (every === "none") return false;
  if (!last) return true;
  const lastDay = todayIso(last);
  const today = todayIso(now);
  if (every === "twice") return lastDay !== today || swedishHour(last) < HALF_DAY_HOUR !== swedishHour(now) < HALF_DAY_HOUR;
  if (every === "weekly") return daysBetween(lastDay, today) >= 7;
  if (every === "monthly") return addMonths(lastDay, 1) <= today;
  return lastDay !== today;
}

/**
 * Mätpunktens läge: utanför gränsen (det senaste värdet), dags att mäta, inte mätt än, eller i ordning.
 * Utanför gränsen går före: då spelar det ingen roll när det mättes.
 */
export type PointState = "out" | "due" | "new" | "ok";

export function pointState(every: string, latest: { ok: boolean; measuredAt: Date } | null, now: Date): PointState {
  if (latest && !latest.ok) return "out";
  if (!latest) return every === "none" ? "ok" : "new";
  return isDue(every, latest.measuredAt, now) ? "due" : "ok";
}

export function stateLabel(s: PointState, m: LogsMessages): string {
  return s === "out" ? m.stOut : s === "due" ? m.stDue : s === "new" ? m.stNew : m.stOk;
}

export function stateTone(s: PointState): "danger" | "warn" | "neutral" | "ok" {
  return s === "out" ? "danger" : s === "due" ? "warn" : s === "new" ? "neutral" : "ok";
}

const limit = z.string().trim().default("").transform((v, ctx) => {
  if (v === "") return null;
  const n = parseValue(v);
  if (n === null) ctx.addIssue({ code: "custom", message: "errLimit" });
  return n;
});

/** En mätpunkt: namnet, sorten, enheten, gränserna, hur ofta och platsen. Lägsta gränsen får inte ligga över den högsta. */
export const pointSchema = z
  .object({
    name: z.string().trim().min(2, "errName").max(80, "errName"),
    kind: z.string().trim().max(40).default(""),
    measure: z.string().trim().max(12, "errMeasure").default(""),
    min: limit,
    max: limit,
    every: z.enum(EVERY, "errEvery"),
    placeId: z.string().max(40).default(""),
  })
  .refine((v) => v.min === null || v.max === null || v.min <= v.max, "errLimitOrder");
export type PointInput = z.infer<typeof pointSchema>;

/**
 * En sort med regel (t.ex. livsmedel): gränsen ska finnas, och får vara strängare men aldrig mildare än
 * sortens. Svarar med felets nyckel, eller null.
 */
export function strictProblem(kind: LogKind | undefined, input: Limits): "errStrict" | null {
  if (!kind?.strict) return null;
  if (kind.max !== undefined && (input.max === null || input.max > kind.max)) return "errStrict";
  if (kind.min !== undefined && (input.min === null || input.min < kind.min)) return "errStrict";
  return null;
}

export type ReadingInput = { pointId: string; value: number; handled: string; note: string };

/**
 * Mätvärdena från formuläret. Mätpunkterna kommer från databasen, aldrig från webbläsaren: för varje
 * mätpunkt läses fältet v_<id> (värdet), h_<id> (vad som gjordes, som nummer i listan) och n_<id>
 * (anteckningen). Tomma värden hoppas över. Ett värde utanför gränsen behöver ett val för vad som gjordes.
 */
export function readReadings(
  points: { id: string; min: number | null; max: number | null; handled: string[] }[],
  form: FormData,
): { readings: ReadingInput[] } | { error: "errValue" | "errHandled" | "errNothing"; pointId?: string } {
  const readings: ReadingInput[] = [];
  for (const p of points) {
    const raw = String(form.get(`v_${p.id}`) ?? "").trim();
    if (raw === "") continue;
    const value = parseValue(raw);
    if (value === null) return { error: "errValue", pointId: p.id };
    const note = String(form.get(`n_${p.id}`) ?? "").trim().slice(0, 500);
    if (withinLimits(value, p)) {
      readings.push({ pointId: p.id, value, handled: "", note });
      continue;
    }
    const choice = String(form.get(`h_${p.id}`) ?? "");
    const handled = /^\d{1,2}$/.test(choice) ? p.handled[Number(choice)] : undefined;
    if (!handled) return { error: "errHandled", pointId: p.id };
    readings.push({ pointId: p.id, value, handled, note });
  }
  return readings.length ? { readings } : { error: "errNothing" };
}

type ErrorKey = Extract<keyof LogsMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: LogsMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errSave;
}

export type { Every };
