/**
 * Årets regler, som rena funktioner: läget för en aktivitet, intervallen och det som skickas in från
 * formulären. Hämtat från qms-appen.
 */
import { z } from "zod";
import { dateStatus, isIsoDate, type DateStatus } from "@/core/dates";
import { fmt } from "@/core/i18n";
import type { YearMessages } from "./messages";

/** Intervallen att välja bland, i månader. */
export const INTERVALS = [1, 2, 3, 6, 12, 24, 36] as const;

export type ActivityStatus = DateStatus & { tone: "danger" | "brand" | "neutral"; label: string };

/** Läget för en aktivitet: försenad, snart (inom varningstiden) eller planerad. Alltid med ett ord. */
export function activityStatus(nextIso: string, today: string, warnDays: number, m: YearMessages): ActivityStatus {
  const s = dateStatus(nextIso, today, warnDays);
  if (s.kind === "late") return { ...s, tone: "danger", label: m.statusLate };
  if (s.kind === "soon") return { ...s, tone: "brand", label: s.days === 0 ? m.statusToday : fmt(m.statusSoon, { n: s.days }) };
  return { ...s, tone: "neutral", label: m.statusPlanned };
}

/** "Varje kvartal", "Varje år". Ett intervall som inte finns i listan skrivs ut i månader. */
export function intervalLabel(months: number, m: YearMessages): string {
  const key = `every${months}` as keyof YearMessages;
  return (INTERVALS as readonly number[]).includes(months) ? m[key] : fmt(m.everyN, { n: months });
}

/** Det som skickas in om en aktivitet. Felen är nycklar till modulens texter. */
export const activitySchema = z.object({
  name: z.string().trim().min(1, "errName").max(200, "errName"),
  intervalMonths: z.coerce.number().int().refine((n) => (INTERVALS as readonly number[]).includes(n), "errInterval"),
  nextAt: z.string().trim().refine(isIsoDate, "errNext"),
  ownerId: z.string().max(40).default(""),
  note: z.string().trim().max(1000).default(""),
});

/** Det som skickas in när en aktivitet markeras som gjord. */
export const doneSchema = z.object({
  doneAt: z.string().trim().refine(isIsoDate, "errDone"),
  note: z.string().trim().max(1000).default(""),
});

type ErrorKey = Extract<keyof YearMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: YearMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errName;
}
