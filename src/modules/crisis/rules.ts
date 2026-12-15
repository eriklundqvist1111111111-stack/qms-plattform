/**
 * Krisplanens regler, som rena funktioner: stegen i en rutin, telefonlistan och när planen ska gås igenom.
 */
import { z } from "zod";
import { addMonths, dateStatus, type DateStatus } from "@/core/dates";
import type { Lang } from "@/core/i18n";
import type { Text } from "@/core/modules";
import type { CrisisContent } from "./content";
import type { CrisisMessages } from "./messages";

/** Krisplanen gås igenom och fastställs på nytt en gång om året. */
export const REVIEW_MONTHS = 12;
/** En rutin har högst så här många steg, och telefonlistan högst så här många egna nummer. */
export const MAX_STEPS = 20;
export const MAX_CONTACTS = 30;

const t = (sv: string, en: string): Text => ({ sv, en });

/**
 * Nummer som alltid står med, efter enhetens egna. Giftinformationscentralens nummer är kontrollerat mot
 * giftinformation.se (december 2026): 112 när det är bråttom, annars det här numret, dygnet runt.
 */
export const NATIONAL_NUMBERS: { label: Text; phone: string }[] = [
  { label: t("SOS Alarm, när det är bråttom", "Emergency services, when it is urgent"), phone: "112" },
  { label: t("Polisen, när det inte är bråttom", "The police, when it is not urgent"), phone: "114 14" },
  { label: t("Sjukvårdsrådgivning", "Healthcare advice"), phone: "1177" },
  { label: t("Giftinformation, när det inte är bråttom", "Poison information, when it is not urgent"), phone: "010-456 67 00" },
];

/** Telefonnummer som länk: bara siffror och plus. */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** Ett steg per rad. Tomma rader och numrering i början tas bort. */
export function splitSteps(text: string): string[] {
  return text.split("\n").map((l) => l.trim().replace(/^(\d+[.)]|[-•*])\s*/, "")).filter(Boolean).slice(0, MAX_STEPS);
}

export type ShownRoutine = { key: string; title: string; steps: string[]; own: boolean };

/** Rutinerna som de visas: enhetens egna steg där de finns, annars förslaget. */
export function shownRoutines(content: CrisisContent, saved: Map<string, string>, lang: Lang): ShownRoutine[] {
  return content.routines.map((r) => {
    const own = splitSteps(saved.get(r.key) ?? "");
    return { key: r.key, title: r.title[lang], steps: own.length ? own : r.steps.map((s) => s[lang]), own: own.length > 0 };
  });
}

export const contactSchema = z.object({
  label: z.string().trim().min(2, "errLabel").max(100, "errLabel"),
  phone: z.string().trim().max(30, "errPhone").refine((p) => p.replace(/[^\d]/g, "").length >= 3 && /^[\d\s+\-()]+$/.test(p), "errPhone"),
});
export type ContactInput = z.infer<typeof contactSchema>;

/** Stegen som de skrivs i formuläret: minst två, ett per rad. */
export const stepsSchema = z.string().max(6000, "errSteps").transform(splitSteps).refine((s) => s.length >= 2 && s.every((x) => x.length <= 400), "errSteps");

/** När krisplanen ska gås igenom nästa gång. Datum som ÅÅÅÅ-MM-DD. */
export function nextReview(adoptedIso: string): string {
  return addMonths(adoptedIso, REVIEW_MONTHS);
}

/** Läget: inte fastställd, eller när den ska gås igenom nästa gång (planerad, snart eller försenad). */
export type PlanState = { kind: "never" } | (DateStatus & { nextAt: string; adoptedAt: string });

export function planState(adoptedIso: string | null, today: string, warnDays: number): PlanState {
  if (!adoptedIso) return { kind: "never" };
  const nextAt = nextReview(adoptedIso);
  return { ...dateStatus(nextAt, today, warnDays), nextAt, adoptedAt: adoptedIso };
}

export function stateLabel(s: PlanState, m: CrisisMessages): string {
  return s.kind === "never" ? m.stNever : s.kind === "late" ? m.stLate : s.kind === "soon" ? m.stSoon : m.stOk;
}

export function stateTone(s: PlanState): "warn" | "danger" | "ok" {
  return s.kind === "never" || s.kind === "soon" ? "warn" : s.kind === "late" ? "danger" : "ok";
}

type ErrorKey = Extract<keyof CrisisMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: CrisisMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errSave;
}
