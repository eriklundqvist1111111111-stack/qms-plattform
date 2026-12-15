/**
 * Kompetensregistrets regler, som rena funktioner: vad som skickas in, vilken rad som gäller för en person
 * och en kompetens, läget (med byggklossen Register med datum) och introduktionen. Hämtat från kök-appens
 * utbildningar.
 */
import { z } from "zod";
import { addMonths, isIsoDate } from "@/core/dates";
import { expiryStatus, type Expiry } from "@/core/expiry";
import type { IntroPoint } from "./content";
import type { CompetenceMessages } from "./messages";

const name = (max: number, error: string) => z.string().trim().min(2, error).max(max, error);

export const staffSchema = z.object({ name: name(100, "errStaffName"), title: z.string().trim().max(100).default(""), userId: z.string().max(40).default("") });

export const skillSchema = z.object({
  name: name(120, "errSkillName"),
  validMonths: z.string().trim().default("").refine((v) => v === "" || (/^\d{1,3}$/.test(v) && Number(v) >= 1 && Number(v) <= 120), "errMonths").transform((v) => (v ? Number(v) : null)),
  forAll: z.string().optional().transform((v) => v === "1"),
});

/** Ett tillfälle för en eller flera personer. Dagen kan inte ligga i framtiden, och slutdatumet ligger efter den. */
export function recordSchema(today: string) {
  return z
    .object({
      skillId: z.string().min(1, "errSkill").max(40),
      staffIds: z.array(z.string().min(1).max(40)).min(1, "errStaff").max(200).transform((list) => [...new Set(list)]),
      takenAt: z.string().trim().refine((v) => isIsoDate(v) && v <= today, "errTakenAt"),
      expiresAt: z.string().trim().default("").refine((v) => v === "" || isIsoDate(v), "errExpiresAt"),
      note: z.string().trim().max(300).default(""),
    })
    .superRefine((v, ctx) => {
      if (v.expiresAt && v.expiresAt <= v.takenAt) ctx.addIssue({ code: "custom", message: "errExpiresAt" });
    });
}

export type RecordInput = z.infer<ReturnType<typeof recordSchema>>;

/** När det går ut: det valda datumet, annars dagen plus kompetensens giltighetstid. Null = tills vidare. */
export function expiryFor(takenIso: string, validMonths: number | null, chosen = ""): string | null {
  return chosen || (validMonths ? addMonths(takenIso, validMonths) : null);
}

export type RecordRow = { id: string; staffId: string; skillId: string; takenAt: string; expiresAt: string | null; note: string; createdAt: Date };

/** Raden som gäller för varje person och kompetens: den med senaste dag (och sist inlagd, om dagen är densamma). */
export function latestRecords<T extends RecordRow>(records: T[]): Map<string, T> {
  const out = new Map<string, T>();
  for (const r of records) {
    const key = `${r.staffId}:${r.skillId}`;
    const prev = out.get(key);
    if (!prev || prev.takenAt < r.takenAt || (prev.takenAt === r.takenAt && prev.createdAt < r.createdAt)) out.set(key, r);
  }
  return out;
}

export type Cell = { skillId: string; skillName: string; record: RecordRow | null; status: Expiry | "missing" };

type SkillRow = { id: string; name: string; forAll: boolean; active: boolean };

/**
 * En persons kompetenser: de hen har (i kompetensernas ordning), och de som alla ska ha men hen saknar.
 * En avstängd kompetens visas inte.
 */
export function cellsFor(staffId: string, skills: SkillRow[], latest: Map<string, RecordRow>, today: string, warnDays: number): Cell[] {
  return skills.flatMap((s): Cell[] => {
    if (!s.active) return [];
    const record = latest.get(`${staffId}:${s.id}`) ?? null;
    if (record) return [{ skillId: s.id, skillName: s.name, record, status: expiryStatus(record.expiresAt, today, warnDays) }];
    return s.forAll ? [{ skillId: s.id, skillName: s.name, record: null, status: "missing" }] : [];
  });
}

export type Counts = { expired: number; soon: number; missing: number };

export function countCells(cells: Cell[]): Counts {
  const of = (kind: string) => cells.filter((c) => (c.status === "missing" ? kind === "missing" : c.status.kind === kind)).length;
  return { expired: of("expired"), soon: of("soon"), missing: of("missing") };
}

/** Introduktionen: hur många punkter som är gjorda. Punkter som inte finns längre räknas inte. */
export function introState(points: IntroPoint[], done: string[]): { done: number; total: number; complete: boolean } {
  const n = points.filter((p) => done.includes(p.key)).length;
  return { done: n, total: points.length, complete: points.length > 0 && n === points.length };
}

type ErrorKey = Extract<keyof CompetenceMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: CompetenceMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errSave;
}
