/**
 * Utrustningsregistrets regler, som rena funktioner: vad som skickas in, läget för det som görs
 * regelbundet, och spärren. Datumens läge kommer från byggklossen Register med datum (src/core/expiry.ts).
 */
import { z } from "zod";
import { addMonths, isIsoDate } from "@/core/dates";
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
const months = z.string().trim().default("").refine((v) => /^\d{1,3}$/.test(v) && Number(v) >= 1 && Number(v) <= 120, "errMonths").transform(Number);
const flag = z.string().optional().transform((v) => v === "1");

export const equipmentSchema = z.object({
  name: z.string().trim().min(2, "errName").max(120, "errName"),
  tag: text(40),
  placeId: z.string().max(40).default(""),
  note: text(1000),
  ownerId: z.string().max(40).default(""),
});
export type EquipmentInput = z.infer<typeof equipmentSchema>;

/** Något som ska göras regelbundet. `lastAt` är när det gjordes senast, om det har gjorts. */
export function checkSchema(today: string) {
  return z.object({
    name: z.string().trim().min(2, "errCheckName").max(80, "errCheckName"),
    months,
    blocks: flag,
    lastAt: z.string().trim().default("").refine((v) => v === "" || (isIsoDate(v) && v <= today), "errLastAt"),
  });
}
export type CheckInput = z.infer<ReturnType<typeof checkSchema>>;

export const checkEditSchema = z.object({ name: z.string().trim().min(2, "errCheckName").max(80, "errCheckName"), months, blocks: flag });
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
export function nextFor(doneIso: string, everyMonths: number, result: Result, chosen = ""): string | null {
  return result === "failed" ? null : chosen || addMonths(doneIso, everyMonths);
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
