/** Reglerna för ändringshanteringen (docs/andringar.md), som rena funktioner. */
import { z } from "zod";
import { isIsoDate } from "@/core/dates";
import type { ChangeMessages } from "./messages";

/** Källan på åtgärderna i handlingsplanen. */
export const SOURCE = "changes";
/** En åtgärd per fråga med svaret Ja. */
export const actionKey = (changeId: string, question: string) => `${changeId}:${question}`;

export const STAGES = ["proposed", "assessed", "doing", "followup", "closed", "rejected"] as const;
export type Stage = (typeof STAGES)[number];

/** Ändringar som någon har något kvar att göra med. */
export const OPEN_STAGES: Stage[] = ["proposed", "assessed", "doing", "followup"];

/** Så många dagar efter genomförandet föreslås uppföljningen. Går att ändra för varje ändring. */
export const FOLLOW_UP_DAYS = 30;

export function stageLabel(stage: string, m: ChangeMessages): string {
  return ({ proposed: m.stageProposed, assessed: m.stageAssessed, doing: m.stageDoing, followup: m.stageFollowUp, closed: m.stageClosed, rejected: m.stageRejected } as Record<string, string>)[stage] ?? stage;
}

export function stageTone(stage: string): "neutral" | "warn" | "brand" | "danger" | "ok" {
  return stage === "assessed" ? "warn" : stage === "doing" || stage === "followup" ? "brand" : stage === "closed" ? "ok" : "neutral";
}

/** "Ä-7" */
export const changeNo = (n: number) => `Ä-${n}`;

/** Förslaget: vad som ska ändras, varför, och när. */
export const proposalSchema = z.object({
  title: z.string().trim().min(3, "errTitle").max(150, "errTitle"),
  what: z.string().trim().min(3, "errWhat").max(3000, "errWhat"),
  why: z.string().trim().max(3000).default(""),
  plannedAt: z.string().trim().refine((v) => v === "" || isIsoDate(v), "errDate").default(""),
  responsibleId: z.string().max(40).default(""),
});

export type Answer = { answer: "yes" | "no"; todo: string };
export type Assessment = Record<string, Answer>;

/** Bedömningen som den är sparad. Det som inte går att läsa räknas som obesvarat. */
export function assessmentOf(value: unknown): Assessment {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Assessment = {};
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    const a = v as { answer?: unknown; todo?: unknown };
    if (a && (a.answer === "yes" || a.answer === "no")) out[key] = { answer: a.answer, todo: typeof a.todo === "string" ? a.todo : "" };
  }
  return out;
}

/**
 * Läser bedömningen ur formuläret: varje fråga ska ha Ja eller Nej, och ett Ja ska ha en rad om vad som
 * behöver göras. Frågorna kommer från innehållet, aldrig från det webbläsaren skickar.
 */
export function readAssessment(questions: { key: string }[], form: (name: string) => string): { ok: true; value: Assessment } | { ok: false; error: "errAnswer" | "errTodo"; key: string } {
  const value: Assessment = {};
  for (const q of questions) {
    const answer = form(`a-${q.key}`);
    if (answer !== "yes" && answer !== "no") return { ok: false, error: "errAnswer", key: q.key };
    const todo = answer === "yes" ? form(`t-${q.key}`).trim().slice(0, 300) : "";
    if (answer === "yes" && todo.length < 3) return { ok: false, error: "errTodo", key: q.key };
    value[q.key] = { answer, todo };
  }
  return { ok: true, value };
}

/** Det som ska göras när ändringen är godkänd: en rad per Ja. */
export function todosOf(assessment: Assessment): { key: string; todo: string }[] {
  return Object.entries(assessment).filter(([, a]) => a.answer === "yes").map(([key, a]) => ({ key, todo: a.todo }));
}

export const riskSchema = z.object({ riskNote: z.string().trim().max(3000).default("") });
/** Ändringen är genomförd: dagen den ska följas upp. */
export const doneSchema = z.object({ followUpAt: z.string().trim().refine(isIsoDate, "errDate") });
/** Uppföljningen: blev det som tänkt, och vad man såg. */
export const followUpSchema = z.object({ ok: z.enum(["yes", "no"], { message: "errFollowUpAnswer" }), note: z.string().trim().min(3, "errFollowUpNote").max(2000, "errFollowUpNote") });

/** Får personen markera ändringen som genomförd och följa upp den? En ansvarig, eller den som håller i ändringen. */
export function canDrive(user: { id: string; isAdmin: boolean; canWrite: boolean }, change: { responsibleId: string | null }): boolean {
  return user.isAdmin || (user.canWrite && change.responsibleId === user.id);
}

export const rejectSchema = z.object({ reason: z.string().trim().min(3, "errRejectReason").max(1000, "errRejectReason") });

/**
 * Får personen godkänna (eller avslå) ändringen? Bara en ansvarig, när ändringen är bedömd, och aldrig den
 * som föreslog den.
 */
export function canApprove(user: { id: string; isAdmin: boolean }, change: { stage: string; proposedById: string | null }): boolean {
  return user.isAdmin && change.stage === "assessed" && change.proposedById !== user.id;
}

/** Felet som text, från schemats nyckel. */
export function firstError(error: z.ZodError, m: ChangeMessages): string {
  const key = error.issues[0]?.message as keyof ChangeMessages | undefined;
  return (key && m[key]) || m.errGeneric;
}
