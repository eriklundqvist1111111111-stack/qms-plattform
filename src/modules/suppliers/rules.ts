/**
 * Leverantörsregistrets regler, som rena funktioner: vad som skickas in, läget för bedömningen (en gång om
 * året för de viktiga) och räkningen av avvikelser per leverantör. Intygens läge kommer från byggklossen
 * Register med datum (src/core/expiry.ts). Registret är hämtat från kök-appen.
 */
import { z } from "zod";
import { addMonths, dateStatus, isIsoDate } from "@/core/dates";
import type { SuppliersMessages } from "./messages";

export const SOURCE = "suppliers";
/** Åtgärden från en bedömning ska vara klar inom så här många dagar. */
export const ACTION_DAYS = 30;
/** En viktig leverantör bedöms en gång om året (appens val, docs/leverantorer.md). */
export const REVIEW_MONTHS = 12;

export function reviewSourceKey(id: string): string {
  return `review:${id}`;
}

export const VERDICTS = ["approved", "remarks", "rejected"] as const;
export type Verdict = (typeof VERDICTS)[number];

export function verdictLabel(v: string, m: SuppliersMessages): string {
  return v === "approved" ? m.verdictApproved : v === "remarks" ? m.verdictRemarks : m.verdictRejected;
}

export function verdictTone(v: string): "ok" | "warn" | "danger" {
  return v === "approved" ? "ok" : v === "remarks" ? "warn" : "danger";
}

const text = (max: number) => z.string().trim().max(max).default("");

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "errName").max(120, "errName"),
  supplies: text(200),
  contact: text(120),
  phone: text(40),
  email: z.string().trim().max(200, "errEmail").default("").refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "errEmail"),
  note: text(1000),
  critical: z.string().optional().transform((v) => v === "1"),
  ownerId: z.string().max(40).default(""),
});
export type SupplierInput = z.infer<typeof supplierSchema>;

export const certSchema = z.object({
  name: z.string().trim().min(2, "errCertName").max(120, "errCertName"),
  expiresAt: z.string().trim().default("").refine((v) => v === "" || isIsoDate(v), "errExpiresAt"),
  location: text(300),
});
export type CertInput = z.infer<typeof certSchema>;

/**
 * En bedömning. Dagen kan inte ligga i framtiden. Punkterna som bockas av måste finnas i modulens lista.
 * En anmärkning eller ett underkännande behöver en kommentar: det ska gå att se varför.
 */
export function reviewSchema(keys: string[], today: string) {
  return z
    .object({
      reviewedAt: z.string().trim().refine((v) => isIsoDate(v) && v <= today, "errReviewedAt"),
      verdict: z.enum(VERDICTS, "errVerdict"),
      checks: z.array(z.string()).default([]).transform((list) => keys.filter((k) => list.includes(k))),
      comment: text(2000),
      actionTitle: text(200),
    })
    .superRefine((v, ctx) => {
      if (v.verdict !== "approved" && !v.comment) ctx.addIssue({ code: "custom", message: "errComment" });
    });
}
export type ReviewInput = z.infer<ReturnType<typeof reviewSchema>>;

export function nextReview(reviewedIso: string): string {
  return addMonths(reviewedIso, REVIEW_MONTHS);
}

/**
 * Läget för bedömningen. Bara viktiga leverantörer har ett datum att hålla: `never` = aldrig bedömd,
 * `late` = mer än ett år sedan, `soon` = inom varningstiden, `planned` = i ordning. Övriga: `none`.
 */
export type ReviewDue = "none" | "never" | "planned" | "soon" | "late";
export type ReviewState = { verdict: Verdict | null; reviewedAt: string | null; next: string | null; due: ReviewDue };

export function reviewState(critical: boolean, latest: { reviewedAt: string; verdict: string } | null, today: string, warnDays: number): ReviewState {
  if (!latest) return { verdict: null, reviewedAt: null, next: null, due: critical ? "never" : "none" };
  const verdict = (VERDICTS as readonly string[]).includes(latest.verdict) ? (latest.verdict as Verdict) : null;
  if (!critical) return { verdict, reviewedAt: latest.reviewedAt, next: null, due: "none" };
  const next = nextReview(latest.reviewedAt);
  return { verdict, reviewedAt: latest.reviewedAt, next, due: dateStatus(next, today, warnDays).kind };
}

/**
 * Det en annan modul har om en leverantör (avvikelserna, leveranserna): hur många det senaste året, hur många
 * som är öppna, och hur många av årets som är öppna (för leveranser: med anmärkning).
 */
export function countLinked(rows: { day: string; open: boolean }[], today: string): { year: number; open: number; openYear: number } {
  const from = addMonths(today, -12);
  const year = rows.filter((r) => r.day >= from);
  return { year: year.length, open: rows.filter((r) => r.open).length, openYear: year.filter((r) => r.open).length };
}

type ErrorKey = Extract<keyof SuppliersMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: SuppliersMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errSave;
}
