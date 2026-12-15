/**
 * Kravlistornas regler, som rena funktioner: läget för ett krav (från modulernas underlag och från
 * företagets egen bedömning), summan för en lista, och det som skickas in.
 */
import { z } from "zod";
import { addMonths } from "@/core/dates";
import type { ComplianceMessages } from "./messages";

export const SOURCE = "compliance";
/** Åtgärden för en brist ska vara klar inom så här många dagar. */
export const ACTION_DAYS = 30;
/** En egen bedömning gäller i ett år. Sedan ska den ses över (appens val, docs/revision.md). */
export const JUDGEMENT_MONTHS = 12;

export function requirementSourceKey(reqKey: string): string {
  return reqKey;
}

/** `none` = inte bedömt: varken underlag från en modul eller en egen bedömning. `na` = gäller inte oss. */
export type Status = "ok" | "review" | "missing" | "na" | "none";
export const JUDGEMENTS = ["ok", "review", "missing", "na"] as const;
export type Judged = (typeof JUDGEMENTS)[number];

export function statusLabel(s: Status, m: ComplianceMessages): string {
  return s === "ok" ? m.stOk : s === "review" ? m.stReview : s === "missing" ? m.stMissing : s === "na" ? m.stNa : m.stNone;
}

export function statusTone(s: Status): "ok" | "warn" | "danger" | "neutral" {
  return s === "ok" ? "ok" : s === "review" ? "warn" : s === "missing" ? "danger" : "neutral";
}

const ORDER = { ok: 0, review: 1, missing: 2 } as const;

/** Läget enligt modulernas underlag: det sämsta av dem. Finns inget underlag (modulerna är av) finns inget läge. */
export function autoStatus(evidence: { status: "ok" | "review" | "missing" }[]): "ok" | "review" | "missing" | null {
  if (evidence.length === 0) return null;
  return evidence.reduce<"ok" | "review" | "missing">((worst, e) => (ORDER[e.status] > ORDER[worst] ? e.status : worst), "ok");
}

export type Judgement = { status: string; judgedAt: string };

/**
 * Kravets läge. Företagets egen bedömning gäller före appens: det är företaget som svarar för den, med namn
 * och datum. En egen bedömning som är äldre än ett år ska ses över. Utan egen bedömning gäller underlaget
 * från modulerna, och finns inget är kravet inte bedömt.
 */
export function requirementStatus(auto: "ok" | "review" | "missing" | null, own: Judgement | null, today: string): { status: Status; by: "own" | "auto" | "none"; stale: boolean } {
  if (own && (JUDGEMENTS as readonly string[]).includes(own.status)) {
    const stale = own.status !== "na" && addMonths(own.judgedAt, JUDGEMENT_MONTHS) < today;
    return { status: stale ? "review" : (own.status as Judged), by: "own", stale };
  }
  return auto ? { status: auto, by: "auto", stale: false } : { status: "none", by: "none", stale: false };
}

export type Summary = { ok: number; review: number; missing: number; none: number; na: number; total: number };

/** Summan för en lista. Krav som inte gäller räknas inte i totalen. */
export function summarize(statuses: Status[]): Summary {
  const s: Summary = { ok: 0, review: 0, missing: 0, none: 0, na: 0, total: 0 };
  for (const x of statuses) s[x]++;
  s.total = statuses.length - s.na;
  return s;
}

/**
 * Listorna enheten använder: de valda, eller, om inget val är gjort, de som är med från början. En vald
 * lista som inte finns längre räknas inte.
 */
export function activeLists<T extends { key: string; optional?: boolean }>(lists: T[], chosen: string[] | null): T[] {
  return lists.filter((l) => (chosen ? chosen.includes(l.key) : !l.optional));
}

/** En egen bedömning. Allt utom I ordning behöver en mening om varför, så att det går att följa upp. */
export const judgeSchema = z
  .object({ status: z.enum(JUDGEMENTS, "errStatus"), note: z.string().trim().max(1000, "errNote").default("") })
  .superRefine((v, ctx) => {
    if (v.status !== "ok" && !v.note) ctx.addIssue({ code: "custom", message: "errNote" });
  });
export type JudgeInput = z.infer<typeof judgeSchema>;

type ErrorKey = Extract<keyof ComplianceMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: ComplianceMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errSave;
}
