/**
 * Ledningens genomgång (docs/revision.md), som rena funktioner: när nästa ska göras, vad som skickas in,
 * och protokollets punkter som de sparas.
 */
import { z } from "zod";
import { addMonths, dateStatus, isIsoDate, type DateStatus } from "@/core/dates";
import { canReadLog, type Role } from "@/core/roles";
import type { AgendaPoint } from "./content";

/** En genomgång om året (appens val: standarden säger med planerade mellanrum, docs/revision.md). */
export const REVIEW_MONTHS = 12;
/** Ett beslut ska vara klart inom så här många dagar, om inget annat sätts i handlingsplanen. */
export const DECISION_DAYS = 30;
/** Högst så här många beslut under en punkt. */
export const MAX_DECISIONS = 8;
/** En genomgång kan skrivas in i efterhand, men inte längre tillbaka än så här. */
export const BACK_MONTHS = 12;

/**
 * Protokollet läses av den ansvariga och av läsaren (en revisor), som ändringsloggen. Det kan stå saker om
 * personal och resurser i det, så personalen ser bara att genomgången är gjord.
 */
export function canSeeReview(role: Role): boolean {
  return canReadLog(role);
}

export function nextReview(heldIso: string): string {
  return addMonths(heldIso, REVIEW_MONTHS);
}

export function reviewDue(heldIso: string, today: string, warnDays: number): DateStatus & { nextAt: string } {
  const nextAt = nextReview(heldIso);
  return { ...dateStatus(nextAt, today, warnDays), nextAt };
}

/** Ett beslut, och åtgärden det blev i handlingsplanen. */
export type Decision = { title: string; actionId?: string };
/** En punkt i protokollet: rubriken som den löd, siffrorna från appen den dagen, anteckningen och besluten. */
export type ReviewPoint = { key: string; title: string; figures: string[]; note: string; decisions: Decision[] };

const pointSchema = z.object({
  key: z.string(),
  title: z.string(),
  figures: z.array(z.string()).default([]),
  note: z.string().default(""),
  decisions: z.array(z.object({ title: z.string(), actionId: z.string().optional() })).default([]),
});

/** Protokollets punkter ur databasen. Går de inte att läsa blir listan tom. */
export function readPoints(json: unknown): ReviewPoint[] {
  const parsed = z.array(pointSchema).safeParse(json);
  return parsed.success ? parsed.data : [];
}

/** Besluten som de skrevs: ett per rad. Streck, punkter och siffror först på raden tas bort. */
export function decisionLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-–•*]|\d{1,2}[.)])\s+/, "").trim().slice(0, 200))
    .filter(Boolean);
}

/** Dagen, vilka som var med och slutsatsen. Dagen får inte ligga i framtiden. */
export function headSchema(today: string) {
  return z.object({
    heldAt: z.string().refine((v) => isIsoDate(v) && v <= today && v >= addMonths(today, -BACK_MONTHS), "errDay"),
    attendees: z.string().trim().min(1, "errAttendees").max(500, "errAttendees"),
    conclusion: z.string().trim().min(1, "errConclusion").max(3000, "errConclusion"),
  });
}

export type PointInput = { key: string; note: string; decisions: string[] };

/**
 * Punkterna från formuläret. Dagordningen kommer från modulens innehåll, aldrig från webbläsaren: för
 * punkt nummer i läses fältet n<i> (anteckningen) och d<i> (besluten, ett per rad).
 */
export function readPointInputs(agenda: AgendaPoint[], form: FormData): { points: PointInput[] } | { tooMany: number } {
  const points = agenda.map((p, i) => ({ key: p.key, note: String(form.get(`n${i}`) ?? "").trim().slice(0, 3000), decisions: decisionLines(String(form.get(`d${i}`) ?? "")) }));
  const tooMany = points.findIndex((p) => p.decisions.length > MAX_DECISIONS);
  return tooMany >= 0 ? { tooMany: tooMany + 1 } : { points };
}

export type DecisionState = "done" | "late" | "open" | "text";

/** Läget för ett beslut: klart, försenat eller pågår. Utan åtgärd i handlingsplanen är det bara text. */
export function decisionState(action: { doneAt: Date | null; dueDate: Date | null } | undefined, now: Date): DecisionState {
  if (!action) return "text";
  if (action.doneAt) return "done";
  return action.dueDate && action.dueDate < now ? "late" : "open";
}

export function countDecisions(states: DecisionState[]): { total: number; done: number; late: number; open: number } {
  const of = (s: DecisionState) => states.filter((x) => x === s).length;
  return { total: states.length, done: of("done"), late: of("late"), open: of("open") + of("text") };
}
