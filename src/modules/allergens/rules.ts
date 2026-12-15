/**
 * Allergenlistans regler, som rena funktioner: vad en rätt är, läget för listan och när den ska
 * kontrolleras nästa gång.
 */
import { z } from "zod";
import { addMonths, toIso, todayIso } from "@/core/dates";
import { ALLERGEN_KEYS } from "./list";
import type { AllergenMessages } from "./messages";

/** Hela listan kontrolleras var tredje månad (appens val, docs/allergener.md): recept och leverantörer byts även när menyn inte gör det. */
export const REVIEW_MONTHS = 3;
/** När menyn har ändrats ska listan kontrolleras inom så här många dagar. */
export const CHANGE_DAYS = 7;
export const MAX_DISHES = 300;

/**
 * En rätt. Antingen minst en allergen eller ett kryss i "Inga av de 14", så att ingen rätt sparas utan att
 * någon har tänkt efter. Formuläret skickar allergenerna som en lista och krysset som none=1.
 */
export const dishSchema = z
  .object({
    name: z.string().trim().min(1, "errName").max(80, "errName"),
    heading: z.string().trim().max(40, "errHeading").default(""),
    allergens: z.array(z.string()).max(14).default([]).transform((a) => [...new Set(a)].filter((k) => ALLERGEN_KEYS.has(k))),
    none: z.string().optional().transform((v) => v === "1"),
    guestNote: z.string().trim().max(120, "errGuestNote").default(""),
  })
  .refine((d) => d.allergens.length > 0 || d.none, "errAllergens")
  .refine((d) => !(d.allergens.length > 0 && d.none), "errBoth");
export type DishInput = z.infer<typeof dishSchema>;

/** Formulärets fält som schemat vill ha dem: allergenerna är flera kryss med samma namn. */
export function dishFields(form: FormData): Record<string, unknown> {
  const text = (k: string) => String(form.get(k) ?? "");
  return { name: text("name"), heading: text("heading"), guestNote: text("guestNote"), none: form.get("none") === "1" ? "1" : undefined, allergens: form.getAll("allergens").filter((v): v is string => typeof v === "string") };
}

/**
 * Listans läge: tom, aldrig kontrollerad, ändrad sedan kontrollen, för gammal eller i ordning. `nextAt` är
 * när den ska kontrolleras senast, och `late` att den dagen har passerat.
 */
export type ListState = { kind: "empty" | "never" | "changed" | "old" | "ok"; nextAt: string | null; late: boolean; reviewedAt: string | null };

export function listState(list: { dishes: number; reviewedAt: Date | null; changedAt: Date | null }, today: string): ListState {
  const reviewedAt = list.reviewedAt ? todayIso(list.reviewedAt) : null;
  if (list.dishes === 0) return { kind: "empty", nextAt: null, late: false, reviewedAt };
  if (!reviewedAt) return { kind: "never", nextAt: null, late: false, reviewedAt };
  if (list.changedAt) {
    const nextAt = toIso(new Date(new Date(`${todayIso(list.changedAt)}T00:00:00Z`).getTime() + CHANGE_DAYS * 86_400_000));
    return { kind: "changed", nextAt, late: nextAt < today, reviewedAt };
  }
  const nextAt = addMonths(reviewedAt, REVIEW_MONTHS);
  return nextAt < today ? { kind: "old", nextAt, late: true, reviewedAt } : { kind: "ok", nextAt, late: false, reviewedAt };
}

export function stateLabel(s: ListState["kind"], m: AllergenMessages): string {
  return s === "ok" ? m.stOk : s === "changed" ? m.stChanged : s === "old" ? m.stOld : s === "never" ? m.stNever : m.stEmpty;
}

export function stateTone(s: ListState): "ok" | "warn" | "danger" | "neutral" {
  return s.kind === "ok" ? "ok" : s.kind === "empty" ? "neutral" : s.late ? "danger" : "warn";
}

/** Rätterna under sina rubriker, i bokstavsordning. Rätter utan rubrik kommer först. */
export function byHeading<T extends { heading: string }>(dishes: T[]): { heading: string; dishes: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const d of dishes) groups.set(d.heading, [...(groups.get(d.heading) ?? []), d]);
  return [...groups.entries()].sort((a, b) => (a[0] === "" ? -1 : b[0] === "" ? 1 : a[0].localeCompare(b[0], "sv"))).map(([heading, list]) => ({ heading, dishes: list }));
}

type ErrorKey = Extract<keyof AllergenMessages, `err${string}`>;

/** Första felet som text. */
export function firstError(e: z.ZodError, m: AllergenMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errSave;
}
