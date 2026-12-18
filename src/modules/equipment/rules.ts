/**
 * Utrustningsregistrets regler, som rena funktioner: vad som skickas in, läget för det som görs
 * regelbundet, och spärren. Datumens läge kommer från byggklossen Register med datum (src/core/expiry.ts).
 */
import { z } from "zod";
import { addMonths, daysBetween, fromIso, isIsoDate, toIso } from "@/core/dates";
import { expiryStatus } from "@/core/expiry";
import type { EquipmentMessages } from "./messages";

export const SOURCE = "equipment";
/** Åtgärden efter ett underkännande ska vara klar inom så här många dagar. */
export const ACTION_DAYS = 30;

export function recordSourceKey(id: string): string {
  return `record:${id}`;
}

/** Utrustningens namn med märkningen: "Skjutmått (M-001)". */
export function label(e: { name: string; tag: string }): string {
  return e.tag ? `${e.name} (${e.tag})` : e.name;
}

export const RESULTS = ["ok", "failed"] as const;
export type Result = (typeof RESULTS)[number];

const text = (max: number) => z.string().trim().max(max).default("");
const months = z.string().trim().default("").refine((v) => /^\d{1,3}$/.test(v) && Number(v) >= 1, "errMonths").transform(Number);

/** Intervallet räknas i dagar, veckor eller månader. En mellanliggande kontroll kan göras var tionde dag. */
export const EVERY = ["day", "week", "month"] as const;
export type Every = (typeof EVERY)[number];
/** Det längsta intervallet i varje sort: ett år i dagar, två år i veckor, tio år i månader. */
export const EVERY_MAX: Record<Every, number> = { day: 365, week: 104, month: 120 };
const every = z.enum(EVERY).default("month");
export const everyOf = (v: string): Every => ((EVERY as readonly string[]).includes(v) ? (v as Every) : "month");

function intervalOk(v: { months: number; every: Every }, ctx: z.RefinementCtx) {
  if (v.months > EVERY_MAX[v.every]) ctx.addIssue({ code: "custom", message: "errMonths", path: ["months"] });
}
const flag = z.string().optional().transform((v) => v === "1");

export const equipmentSchema = z.object({
  name: z.string().trim().min(2, "errName").max(120, "errName"),
  tag: text(40),
  placeId: z.string().max(40).default(""),
  note: text(1000),
  maker: text(80),
  model: text(80),
  serial: text(80),
  ownerId: z.string().max(40).default(""),
});
export type EquipmentInput = z.infer<typeof equipmentSchema>;

/** Något som ska göras regelbundet. `lastAt` är när det gjordes senast, om det har gjorts. */
export function checkSchema(today: string) {
  return z.object({
    name: z.string().trim().min(2, "errCheckName").max(80, "errCheckName"),
    months,
    every,
    blocks: flag,
    lastAt: z.string().trim().default("").refine((v) => v === "" || (isIsoDate(v) && v <= today), "errLastAt"),
  }).superRefine(intervalOk);
}
export type CheckInput = z.infer<ReturnType<typeof checkSchema>>;

export const checkEditSchema = z.object({ name: z.string().trim().min(2, "errCheckName").max(80, "errCheckName"), months, every, blocks: flag }).superRefine(intervalOk);
export type CheckEdit = z.infer<typeof checkEditSchema>;

/**
 * Ett tillfälle. Dagen kan inte ligga i framtiden, och nästa gång ligger efter den. Ett underkännande
 * behöver en anteckning om vad som var fel.
 */
export function recordSchema(today: string) {
  return z
    .object({
      doneAt: z.string().trim().refine((v) => isIsoDate(v) && v <= today, "errDoneAt"),
      result: z.enum(RESULTS, "errResult"),
      nextAt: z.string().trim().default("").refine((v) => v === "" || isIsoDate(v), "errNextAt"),
      note: text(1000),
      location: text(300),
      actionTitle: text(200),
    })
    .superRefine((v, ctx) => {
      if (v.nextAt && v.nextAt <= v.doneAt) ctx.addIssue({ code: "custom", message: "errNextAt" });
      if (v.result === "failed" && !v.note) ctx.addIssue({ code: "custom", message: "errNote" });
    });
}
export type RecordInput = z.infer<ReturnType<typeof recordSchema>>;

/** Nästa gång: det valda datumet, annars dagen plus intervallet. Efter ett underkännande finns ingen nästa gång. */
export function nextFor(doneIso: string, count: number, result: Result, chosen = "", unit: Every = "month"): string | null {
  return result === "failed" ? null : chosen || addInterval(doneIso, count, unit);
}

/** Dagen plus intervallet. */
export function addInterval(iso: string, count: number, unit: Every): string {
  if (unit === "month") return addMonths(iso, count);
  return toIso(new Date(fromIso(iso).getTime() + count * (unit === "week" ? 7 : 1) * 86_400_000));
}

/**
 * Hur många dagar i förväg något räknas som Snart dags: enhetens varningstid, men högst halva intervallet. En
 * kontroll som görs var tionde dag skulle annars alltid stå som Snart dags.
 */
export function warnFor(warnDays: number, count: number, unit: string): number {
  const days = count * { day: 1, week: 7, month: 30 }[everyOf(unit)];
  return Math.max(1, Math.min(warnDays, Math.floor(days / 2)));
}

/** Intervallet i ord: "Var 10:e dag", "Varje månad". */
export function everyText(count: number, unit: string, m: EquipmentMessages): string {
  const u = everyOf(unit);
  const one = { day: m.everyDayOne, week: m.everyWeekOne, month: m.everyOne }[u];
  const many = { day: m.everyDay, week: m.everyWeek, month: m.every }[u];
  return count === 1 ? one : many.replace("{n}", String(count));
}

/**
 * Översikten överst i registret: hur mycket som har gått ut, ska göras i dag, i morgon, inom sju dagar och inom
 * trettio dagar. Varje sak räknas en gång, i den första ruta den passar i, så att rutorna går att lägga ihop.
 * `failed` och det som aldrig är gjort men spärrar räknas som försenat.
 */
export type DueCounts = { late: number; today: number; tomorrow: number; week: number; month: number; ok: number };
export function dueCounts(list: { kind: CheckKind; next: string | null; late: boolean }[], today: string): DueCounts {
  const out: DueCounts = { late: 0, today: 0, tomorrow: 0, week: 0, month: 0, ok: 0 };
  for (const s of list) {
    if (s.late) out.late++;
    else if (!s.next) out.ok += s.kind === "valid" ? 1 : 0;
    else {
      const days = daysBetween(today, s.next);
      if (days <= 0) out.today++;
      else if (days === 1) out.tomorrow++;
      else if (days <= 7) out.week++;
      else if (days <= 30) out.month++;
      else out.ok++;
    }
  }
  return out;
}

/**
 * Läget för något som görs regelbundet: `missing` = aldrig gjort, `failed` = senaste gången blev underkänd,
 * annars efter datumet för nästa gång (gäller, snart eller har gått ut).
 */
export type CheckKind = "valid" | "soon" | "expired" | "failed" | "missing";
export type CheckState = { kind: CheckKind; next: string | null };

export function checkState(latest: { result: string; nextAt: string | null } | null, today: string, warnDays: number): CheckState {
  if (!latest) return { kind: "missing", next: null };
  if (latest.result === "failed") return { kind: "failed", next: null };
  if (!latest.nextAt) return { kind: "valid", next: null };
  const s = expiryStatus(latest.nextAt, today, warnDays);
  return { kind: s.kind === "open" ? "valid" : s.kind, next: latest.nextAt };
}

/** Är det inte i ordning? Det som aldrig är gjort räknas bara när det spärrar. */
export function isLate(kind: CheckKind, blocks: boolean): boolean {
  return kind === "expired" || kind === "failed" || (kind === "missing" && blocks);
}

/** Spärrar det här utrustningen just nu? Bara det som är märkt så, när det inte är i ordning. */
export function isBlocking(c: { blocks: boolean; state: CheckState }): boolean {
  return c.blocks && (c.state.kind === "expired" || c.state.kind === "failed" || c.state.kind === "missing");
}

/** Avvikelserna om en utrustning: hur många det senaste året, och hur många som är öppna. */
export function countLinked(rows: { day: string; open: boolean }[], today: string): { year: number; open: number } {
  const from = addMonths(today, -12);
  return { year: rows.filter((r) => r.day >= from).length, open: rows.filter((r) => r.open).length };
}

type ErrorKey = Extract<keyof EquipmentMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: EquipmentMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errSave;
}

/** Fältet som det första felet gäller (fältets `name`), så att felet kan visas vid fältet. */
export function firstField(e: z.ZodError): string | undefined {
  const at = e.issues[0]?.path[0];
  return typeof at === "string" ? at : undefined;
}
