/**
 * Riskbedömningens regler, som rena funktioner: nivån ur sannolikhet och konsekvens, vad en hög risk
 * kräver, läget per område och när bedömningen ska ses över. Frågelistan kommer från förskoleappen,
 * matrisen från avvikelse-appen.
 */
import { z } from "zod";
import { addMonths, dateStatus, isIsoDate, type DateStatus } from "@/core/dates";
import type { RiskArea } from "./content";
import type { RiskMessages } from "./messages";

export const ANSWERS = ["YES", "NO", "NA"] as const;
export type Answer = (typeof ANSWERS)[number];

export const LEVELS = ["HIGH", "MEDIUM", "LOW"] as const;
export type Level = (typeof LEVELS)[number];

/** Källan på åtgärderna från riskbedömningen (Action.source), och nyckeln för en risks åtgärd. */
export const SOURCE = "risks";
export function riskSourceKey(riskId: string): string {
  return `risk:${riskId}`;
}

/** Sannolikhet × konsekvens, båda 1–3: 1, 2, 3, 4, 6 eller 9. Null om något saknas. */
export function riskScore(probability: number | null | undefined, consequence: number | null | undefined): number | null {
  const ok = (n: unknown): n is number => n === 1 || n === 2 || n === 3;
  return ok(probability) && ok(consequence) ? probability * consequence : null;
}

/** 1–2 låg, 3–4 medel, 6–9 hög. En hög risk är det föreskrifterna kallar en allvarlig risk. */
export function levelOfScore(score: number | null): Level | null {
  if (score === null) return null;
  return score >= 6 ? "HIGH" : score >= 3 ? "MEDIUM" : "LOW";
}

export type Assessed = { answer: Answer; probability: number | null; consequence: number | null };

/** Nivån på en rad. Bara ett Nej är en risk. */
export function levelOf(r: Assessed): Level | null {
  return r.answer === "NO" ? levelOfScore(riskScore(r.probability, r.consequence)) : null;
}

/** Hur viktig åtgärden är i handlingsplanen. */
export const PRIORITY: Record<Level, number> = { HIGH: 1, MEDIUM: 2, LOW: 3 };

export function levelLabel(level: Level, m: RiskMessages): string {
  return level === "HIGH" ? m.levelHigh : level === "MEDIUM" ? m.levelMedium : m.levelLow;
}

export const LEVEL_TONE: Record<Level, "danger" | "warn" | "ok"> = { HIGH: "danger", MEDIUM: "warn", LOW: "ok" };

export function answerLabel(answer: Answer, m: RiskMessages): string {
  return answer === "YES" ? m.yes : answer === "NO" ? m.no : m.na;
}

const scale = z.union([z.literal(""), z.coerce.number().int().min(1).max(3)]).optional().transform((v) => (typeof v === "number" ? v : null));
const text = (max: number) => z.string().trim().max(max).default("");

/**
 * Det som skickas in om en risk. Felen är nycklar till modulens texter. Nej kräver sannolikhet och
 * konsekvens. En hög risk kräver en åtgärd, om det inte redan finns en öppen (`hasOpenAction`). En åtgärd
 * har alltid vad, vem och när: det är det handlingsplanen ska visa.
 */
export function riskSchema(hasOpenAction: boolean) {
  return z
    .object({
      answer: z.enum(ANSWERS, "errAnswer"),
      probability: scale,
      consequence: scale,
      note: text(2000),
      addAction: z.string().optional().transform((v) => v === "1"),
      actionTitle: text(200),
      responsibleId: text(40),
      dueDate: z.string().trim().default("").refine((v) => v === "" || isIsoDate(v), "errDue"),
    })
    .superRefine((v, ctx) => {
      if (v.answer !== "NO") return;
      const level = levelOfScore(riskScore(v.probability, v.consequence));
      if (!level) return void ctx.addIssue({ code: "custom", message: "errLevel" });
      const wantsAction = !hasOpenAction && (level === "HIGH" || v.addAction);
      if (wantsAction && (!v.actionTitle || !v.responsibleId || !v.dueDate)) ctx.addIssue({ code: "custom", message: level === "HIGH" ? "errHighAction" : "errAction" });
    })
    .transform((v) => {
      const risk = v.answer === "NO";
      const level = risk ? levelOfScore(riskScore(v.probability, v.consequence)) : null;
      const action = risk && !hasOpenAction && (level === "HIGH" || v.addAction) ? { title: v.actionTitle, responsibleId: v.responsibleId, dueDate: v.dueDate } : null;
      // Sannolikhet, konsekvens och anteckning hör bara till en risk.
      return { answer: v.answer, probability: risk ? v.probability : null, consequence: risk ? v.consequence : null, note: risk ? v.note : "", level, action };
    });
}

export type RiskInput = z.infer<ReturnType<typeof riskSchema>>;

export const ownTitleSchema = z.string().trim().min(3, "errTitle").max(200, "errTitle");

type ErrorKey = Extract<keyof RiskMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: RiskMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errSave;
}

export type Counts = Record<Level, number>;

/** Antal risker per nivå. */
export function countLevels(rows: Assessed[]): Counts {
  const out: Counts = { HIGH: 0, MEDIUM: 0, LOW: 0 };
  for (const r of rows) {
    const level = levelOf(r);
    if (level) out[level]++;
  }
  return out;
}

export type AreaStatus = { slug: string; answered: number; total: number; levels: Counts };

/** Läget i ett område: hur många frågor som är besvarade, och riskerna per nivå. */
export function areaStatus(area: RiskArea, byKey: Map<string, Assessed>): AreaStatus {
  const rows = area.questions.flatMap((q) => (byKey.has(q.key) ? [byKey.get(q.key)!] : []));
  return { slug: area.slug, answered: rows.length, total: area.questions.length, levels: countLevels(rows) };
}

/** Frågor som är kvar att besvara i alla områden. */
export function unanswered(areas: RiskArea[], byKey: Map<string, unknown>): number {
  return areas.reduce((n, a) => n + a.questions.filter((q) => !byKey.has(q.key)).length, 0);
}

/** Riskbedömningen ses över en gång om året (docs/risker.md). */
export const REVIEW_MONTHS = 12;

export function nextReview(doneIso: string): string {
  return addMonths(doneIso, REVIEW_MONTHS);
}

/** Läget för nästa genomgång: försenad, snart eller planerad. */
export function reviewStatus(doneIso: string, today: string, warnDays: number): DateStatus & { nextAt: string } {
  const nextAt = nextReview(doneIso);
  return { ...dateStatus(nextAt, today, warnDays), nextAt };
}
