/**
 * Brandskyddets regler, som rena funktioner: vad som är ifyllt, vad en övning ska innehålla och när saker
 * ska göras igen. Hämtat från förskoleappen.
 */
import { z } from "zod";
import { addMonths, dateStatus, isIsoDate, type DateStatus } from "@/core/dates";
import { fmt } from "@/core/i18n";
import type { FireMessages } from "./messages";

/** Källan på åtgärderna från en övning (Action.source), och nyckeln för en övnings åtgärd. */
export const SOURCE = "fire";
export function drillSourceKey(id: string): string {
  return `drill:${id}`;
}

export const OWNERS = ["own", "landlord", "shared"] as const;
export type Owner = (typeof OWNERS)[number];

/** Tre år mellan brandskyddsutbildningarna, och ett år till nästa övning om inget annat väljs (docs/brandskydd.md). */
export const TRAINING_MONTHS = 36;
export const DRILL_MONTHS = 12;
/** Dagar en åtgärd från en övning får ta. */
export const ACTION_DAYS = 30;

export const SECTIONS = ["responsibility", "equipment", "assembly", "rules", "training"] as const;
export type Section = (typeof SECTIONS)[number];

export type Info = { owner: string; ownerNote: string; landlord: string; leadName: string; equipment: string; assembly: string; rules: string; trainingAt: Date | null };

/** Vilka delar av "Så har vi det" som är ifyllda. */
export function filled(info: Info | null): Record<Section, boolean> {
  return {
    responsibility: !!info && (OWNERS as readonly string[]).includes(info.owner) && (info.owner !== "shared" || info.ownerNote.trim().length >= 3),
    equipment: !!info && info.equipment.trim().length >= 3,
    assembly: !!info && info.assembly.trim().length >= 2,
    rules: !!info && info.rules.trim().length >= 3,
    training: !!info?.trainingAt,
  };
}

const text = (max: number) => z.string().trim().max(max).default("");
const day = (error: string) => z.string().trim().refine(isIsoDate, error);

/** Det som skickas in per del. Felen är nycklar till modulens texter. */
export const sectionSchemas = {
  responsibility: z
    .object({ owner: z.enum(OWNERS, "errOwner"), ownerNote: text(2000), landlord: text(200), leadName: text(120) })
    .superRefine((v, ctx) => {
      if (v.owner === "shared" && v.ownerNote.length < 3) ctx.addIssue({ code: "custom", message: "errOwnerNote" });
    }),
  equipment: z.object({ equipment: z.string().trim().min(3, "errEquipment").max(2000, "errEquipment") }),
  assembly: z.object({ assembly: z.string().trim().min(2, "errAssembly").max(300, "errAssembly") }),
  rules: z.object({ rules: z.string().trim().min(3, "errRules").max(4000, "errRules") }),
  training: z.object({ trainingAt: day("errTrainingAt"), trainingNote: text(300) }),
} as const;

/** Det som skickas in om en övning. `checkKeys` är punkterna som går att bocka av. */
export function drillSchema(checkKeys: string[], today: string) {
  const part = z.union([z.literal(""), z.coerce.number().int().min(0).max(599)]).optional().transform((v) => (typeof v === "number" ? v : null));
  return z
    .object({
      heldAt: day("errHeldAt").refine((v) => v <= today, "errHeldAtFuture"),
      people: z.coerce.number("errPeople").int("errPeople").min(1, "errPeople").max(5000, "errPeople"),
      minutes: part,
      seconds: part,
      scenario: text(300),
      checks: z.array(z.string()).max(60).transform((list) => [...new Set(list)].filter((k) => checkKeys.includes(k))),
      wentWell: text(2000),
      improve: text(2000),
      actionTitle: text(200),
      nextAt: z.string().trim().default("").refine((v) => v === "" || isIsoDate(v), "errNextAt"),
    })
    .superRefine((v, ctx) => {
      if (v.nextAt && v.nextAt <= v.heldAt) ctx.addIssue({ code: "custom", message: "errNextAt" });
    })
    .transform(({ minutes, seconds, ...v }) => ({
      ...v,
      seconds: minutes === null && seconds === null ? null : (minutes ?? 0) * 60 + (seconds ?? 0),
      // Utan valt datum hålls nästa övning ett år senare.
      nextAt: v.nextAt || addMonths(v.heldAt, DRILL_MONTHS),
    }));
}

export type DrillInput = z.infer<ReturnType<typeof drillSchema>>;

/** T.ex. "2 min 30 s". */
export function duration(seconds: number, m: FireMessages): string {
  const min = Math.floor(seconds / 60);
  const s = seconds % 60;
  return [min ? fmt(m.minutes, { n: min }) : "", s || !min ? fmt(m.seconds, { n: s }) : ""].filter(Boolean).join(" ");
}

export function trainingDue(trainingIso: string): string {
  return addMonths(trainingIso, TRAINING_MONTHS);
}

/** Läget för ett datum som kommer: försenat, snart eller planerat. */
export function dueStatus(nextIso: string, today: string, warnDays: number): DateStatus & { nextAt: string } {
  return { ...dateStatus(nextIso, today, warnDays), nextAt: nextIso };
}

type ErrorKey = Extract<keyof FireMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: FireMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errSave;
}
