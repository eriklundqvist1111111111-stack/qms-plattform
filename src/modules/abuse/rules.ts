/**
 * Reglerna för kränkande behandling, som rena funktioner: vad som ska anmälas och utredas, stegen, tiderna
 * och det som skickas in.
 *
 * Skollagen 6 kap. 10 och 10 a §§, som de lyder från den 1 augusti 2026 (docs/krankande-behandling.md): all
 * personal ska motverka kränkningar och se till att de tas om hand. Rektorn ska få veta när det är allvarligt
 * eller upprepat, och alltid när någon i personalen är inblandad. Rektorn anmäler då till huvudmannen, som
 * utreder skyndsamt och bestämmer åtgärder.
 */
import { z } from "zod";
import { addMonths, dateStatus, isIsoDate, type DateStatus } from "@/core/dates";
import type { AbuseMessages } from "./messages";
import type { PlanPart } from "./content";

export const SOURCE = "abuse";
/** Lagen säger skyndsamt, utan dagar. Det här är appens förslag: när den börjar påminna. */
export const PRINCIPAL_DAYS = 1;
export const INVESTIGATE_DAYS = 7;
export const FOLLOW_UP_DAYS = 14;
/** En ny plan ska göras varje år (skollagen 6 kap. 8 §). */
export const PLAN_MONTHS = 12;
/** Via QR-koden tas högst så här många rapporter emot per enhet på tio minuter. */
export const QR_MAX_PER_10_MIN = 20;
/** Högst så här många åtgärder läggs i handlingsplanen från en utredning. */
export const MAX_ACTIONS = 5;

export type CaseFields = { serious: boolean; byStaff: boolean; dueFrom: Date; principalAt: Date | null; investigatedAt: Date | null; closedAt: Date | null };

/** Ska anmälas till huvudmannen och utredas: allvarligt eller upprepat, eller någon i personalen inblandad. */
export function mustInvestigate(c: Pick<CaseFields, "serious" | "byStaff">): boolean {
  return c.serious || c.byStaff;
}

/**
 * Var ärendet står. En händelse som inte ska utredas tas om hand och avslutas (*handle*). Annars: anmäl till
 * huvudmannen (*principal*), utred och bestäm åtgärder (*investigate*), följ upp (*followup*).
 */
export type Stage = "handle" | "principal" | "investigate" | "followup" | "closed";

export function stageOf(c: CaseFields): Stage {
  if (c.closedAt) return "closed";
  if (!mustInvestigate(c)) return "handle";
  if (!c.principalAt) return "principal";
  return c.investigatedAt ? "followup" : "investigate";
}

const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

/** När nästa steg ska vara gjort, enligt appens förslag. En händelse som tas om hand i vardagen har ingen tid. */
export function dueOf(c: CaseFields): Date | null {
  const stage = stageOf(c);
  if (stage === "principal") return addDays(c.dueFrom, PRINCIPAL_DAYS);
  if (stage === "investigate") return addDays(c.dueFrom, INVESTIGATE_DAYS);
  return stage === "followup" ? addDays(c.investigatedAt!, FOLLOW_UP_DAYS) : null;
}

export function isLate(c: CaseFields, now: Date): boolean {
  const due = dueOf(c);
  return !!due && due.getTime() < now.getTime();
}

export function stageLabel(s: Stage, m: AbuseMessages): string {
  return s === "handle" ? m.stHandle : s === "principal" ? m.stPrincipal : s === "investigate" ? m.stInvestigate : s === "followup" ? m.stFollowUp : m.stClosed;
}

/** Vad som ska göras härnäst, i en mening som börjar med liten bokstav ("anmäl till huvudmannen"). */
export function stageTodo(s: Stage, m: AbuseMessages): string {
  return s === "handle" ? m.todoHandle : s === "principal" ? m.todoPrincipal : s === "investigate" ? m.todoInvestigate : s === "followup" ? m.todoFollowUp : "";
}

const text = (min: number, max: number, error: string) => z.string().trim().min(min, error).max(max, error);
const flag = z.string().optional().transform((v) => v === "1" || v === "on");

/** En rapport: vad som har hänt, och de två frågorna som avgör om rektorn ska anmäla den till huvudmannen. */
export const reportSchema = z.object({ text: text(3, 2000, "errText"), serious: flag, byStaff: flag, placeId: z.string().max(40).default("") });
export type ReportInput = z.infer<typeof reportSchema>;

/** Händelsen togs om hand i vardagen: vad personalen gjorde. */
export const handleSchema = z.object({ handled: text(3, 2000, "errHandled") });

/** Dagen då huvudmannen fick veta. Inte i framtiden. */
export const principalSchema = (today: string) => z.object({ day: z.string().refine((d) => isIsoDate(d) && d <= today, "errDay") });

/** Åtgärderna till handlingsplanen: en per rad, högst fem. */
export function actionLines(raw: string): string[] {
  return raw.split("\n").map((l) => l.trim().replace(/^(\d+[.)]|[-•*])\s*/, "")).filter(Boolean).slice(0, MAX_ACTIONS).map((l) => l.slice(0, 200));
}

/** Utredningen: vad som kom fram, om ett barn har blivit kränkt, och i så fall åtgärderna. */
export const investigateSchema = z
  .object({
    investigation: text(3, 4000, "errInvestigation"),
    found: z.enum(["yes", "no"], "errFound"),
    measures: z.string().trim().max(4000, "errMeasures").default(""),
    actions: z.string().max(2000).default("").transform(actionLines),
  })
  .refine((v) => v.found === "no" || v.measures.length >= 3, "errMeasures");
export type InvestigateInput = z.infer<typeof investigateSchema>;

export const followUpSchema = z.object({ followUp: text(3, 4000, "errFollowUp") });

/** Nyckeln för åtgärderna som en utredning lägger i handlingsplanen. */
export function caseSourceKey(id: string): string {
  return `case:${id}`;
}

// ---- Planen ----

/** Texten i en del: den sparade, annars förslaget. */
export function partText(content: unknown, part: PlanPart, lang: "sv" | "en"): string {
  const saved = typeof content === "object" && content !== null ? (content as Record<string, unknown>)[part.key] : undefined;
  return typeof saved === "string" ? saved : part.template[lang];
}

/** Alla delar är klara, så att planen kan fastställas. */
export function canAdopt(parts: PlanPart[], doneParts: string[]): boolean {
  return parts.every((p) => doneParts.includes(p.key));
}

export const partSchema = z.object({ key: z.string().max(40), text: text(3, 6000, "errPartText"), done: flag });

/** När nästa års plan ska vara klar: ett år efter att den här fastställdes. Datum som ÅÅÅÅ-MM-DD. */
export function nextPlan(adoptedIso: string): string {
  return addMonths(adoptedIso, PLAN_MONTHS);
}

/** Planens läge: inte fastställd, eller när nästa ska göras (planerad, snart eller försenad). */
export type PlanState = { kind: "never" } | (DateStatus & { nextAt: string; adoptedAt: string });

export function planState(adoptedIso: string | null, today: string, warnDays: number): PlanState {
  if (!adoptedIso) return { kind: "never" };
  const nextAt = nextPlan(adoptedIso);
  return { ...dateStatus(nextAt, today, warnDays), nextAt, adoptedAt: adoptedIso };
}

type ErrorKey = Extract<keyof AbuseMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: AbuseMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errSave;
}
