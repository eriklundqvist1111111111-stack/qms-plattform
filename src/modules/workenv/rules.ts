/**
 * Arbetsmiljömodulens regler, som rena funktioner: policyns delar, vad en uppgiftsfördelning ska
 * innehålla, den årliga uppföljningens svar och när saker ska göras igen. Hämtat från förskoleappen.
 */
import { z } from "zod";
import { addMonths, dateStatus, isIsoDate, type DateStatus } from "@/core/dates";
import type { Lang } from "@/core/i18n";
import type { PolicyPart, ReviewPoint } from "./content";
import type { WorkEnvMessages } from "./messages";

/** Källan på åtgärderna från den årliga uppföljningen (Action.source). */
export const SOURCE = "workenv";

/** Policyn ses över, och uppföljningen görs, en gång om året. */
export const REVIEW_MONTHS = 12;

export function nextDue(doneIso: string): string {
  return addMonths(doneIso, REVIEW_MONTHS);
}

export function dueStatus(doneIso: string, today: string, warnDays: number): DateStatus & { nextAt: string } {
  const nextAt = nextDue(doneIso);
  return { ...dateStatus(nextAt, today, warnDays), nextAt };
}

// --- Policyn ---

/** Texten i en del: den sparade, annars förslaget. */
export function partText(content: unknown, part: PolicyPart, lang: Lang): string {
  const saved = typeof content === "object" && content !== null && !Array.isArray(content) ? (content as Record<string, unknown>)[part.key] : undefined;
  return typeof saved === "string" ? saved : part.template[lang];
}

/** Policyn går att fastställa när alla delar är klara. */
export function canAdopt(parts: PolicyPart[], doneParts: string[]): boolean {
  return parts.length > 0 && parts.every((p) => doneParts.includes(p.key));
}

export const partSchema = z.object({
  key: z.string().min(2).max(40),
  text: z.string().trim().min(10, "errPartText").max(6000, "errPartText"),
  done: z.string().optional().transform((v) => v === "1"),
});

// --- Skyddsombudet ---

export const REP_KINDS = ["own", "regional", "none"] as const;
export type RepKind = (typeof REP_KINDS)[number];

export const repSchema = z
  .object({ kind: z.enum(REP_KINDS, "errRepKind"), name: z.string().trim().max(120).default(""), contact: z.string().trim().max(200).default("") })
  .superRefine((v, ctx) => {
    if (v.kind !== "none" && v.name.length < 2) ctx.addIssue({ code: "custom", message: "errRepName" });
  })
  // Utan skyddsombud sparas inget namn.
  .transform((v) => (v.kind === "none" ? { kind: v.kind, name: "", contact: "" } : v));

/** Skyddsombudet är ordnat när det finns ett namn: ett eget, eller det regionala man kan vända sig till. */
export function repKnown(rep: { kind: string; name: string } | null): boolean {
  return !!rep && rep.kind !== "none" && rep.name.trim().length > 0;
}

// --- Uppgiftsfördelningen ---

const text = (max: number, error: string) => z.string().trim().min(2, error).max(max, error);

/** Det som skickas in om en fördelning. `taskKeys` är uppgifterna som går att välja. Felen är nycklar till texterna. */
export function assignmentSchema(taskKeys: string[]) {
  return z
    .object({
      assigneeId: z.string().max(40).default(""),
      assigneeName: z.string().trim().max(100).default(""),
      assigneeRole: text(100, "errRole"),
      assignedBy: text(100, "errAssignedBy"),
      area: text(100, "errArea"),
      tasks: z.array(z.string()).max(60).transform((list) => [...new Set(list)].filter((k) => taskKeys.includes(k))),
      otherTasks: z.string().trim().max(2000).default(""),
      validFrom: z.string().trim().refine(isIsoDate, "errValidFrom"),
      confirmed: z.string().optional(),
    })
    .superRefine((v, ctx) => {
      if (!v.assigneeId && v.assigneeName.length < 2) ctx.addIssue({ code: "custom", message: "errAssignee" });
      else if (v.tasks.length === 0 && v.otherTasks.length < 3) ctx.addIssue({ code: "custom", message: "errTasks" });
      else if (v.confirmed !== "1") ctx.addIssue({ code: "custom", message: "errConfirm" });
    });
}

export type AssignmentInput = z.infer<ReturnType<typeof assignmentSchema>>;

export type AssignmentState = "acknowledged" | "waiting" | "paper" | "ended";

/**
 * Läget för en fördelning: avslutad, kvitterad i appen, väntar på kvittens, eller på papper (personen
 * finns inte i appen, och fördelningen skrivs ut och skrivs under).
 */
export function assignmentState(a: { assigneeId: string | null; acknowledgedAt: Date | null; endedAt: Date | null }): AssignmentState {
  if (a.endedAt) return "ended";
  if (a.acknowledgedAt) return "acknowledged";
  return a.assigneeId ? "waiting" : "paper";
}

// --- Den årliga uppföljningen ---

export const ANSWERS = ["ok", "issue", "na"] as const;
export type Answer = (typeof ANSWERS)[number];

/** En rad i uppföljningen: punkten som den löd, svaret, en anteckning och åtgärden en brist blev. */
export type ReviewResult = { key: string; text: string; result: Answer; note: string; action?: { id: string; title: string } };

const resultSchema = z.object({
  key: z.string(),
  text: z.string(),
  result: z.enum(ANSWERS),
  note: z.string().default(""),
  action: z.object({ id: z.string(), title: z.string() }).optional(),
});

/** Uppföljningens rader ur databasen. Går de inte att läsa blir listan tom. */
export function readResults(json: unknown): ReviewResult[] {
  const parsed = z.array(resultSchema).safeParse(json);
  return parsed.success ? parsed.data : [];
}

/**
 * Svaren från formuläret. Punkterna kommer från modulens innehåll, aldrig från webbläsaren: för punkt
 * nummer i läses fältet a<i> (svaret) och n<i> (anteckningen). Alla punkter ska ha ett svar.
 */
export function readAnswers(points: ReviewPoint[], form: FormData, lang: Lang): { results: ReviewResult[] } | { missing: number } {
  const results: ReviewResult[] = [];
  let missing = 0;
  points.forEach((p, i) => {
    const a = String(form.get(`a${i}`) ?? "");
    if (!(ANSWERS as readonly string[]).includes(a)) return void missing++;
    // En anteckning sparas bara på en brist: det är den som följs upp.
    results.push({ key: p.key, text: p.text[lang], result: a as Answer, note: a === "issue" ? String(form.get(`n${i}`) ?? "").trim().slice(0, 1000) : "" });
  });
  return missing ? { missing } : { results };
}

export function summary(results: ReviewResult[]): { ok: number; issue: number; na: number } {
  const of = (a: Answer) => results.filter((r) => r.result === a).length;
  return { ok: of("ok"), issue: of("issue"), na: of("na") };
}

/** Dagar en åtgärd från uppföljningen får ta. */
export const ACTION_DAYS = 60;

type ErrorKey = Extract<keyof WorkEnvMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: WorkEnvMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errSave;
}
