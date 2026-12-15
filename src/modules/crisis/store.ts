/**
 * Krisplanen ur databasen. Allt går genom spärren (src/core/db.ts), så bara den aktuella enhetens plan syns.
 */
import "server-only";
import { todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { planState, type PlanState } from "./rules";

export { warnDaysFor } from "@/core/unit-store";

/** Enhetens egna steg (nyckel -> text), telefonlistan och när planen fastställdes. */
export async function loadCrisis() {
  const [routines, contacts, plan] = await Promise.all([
    prisma.crisisRoutine.findMany({ select: { key: true, steps: true } }),
    prisma.crisisContact.findMany({ orderBy: [{ sort: "asc" }, { createdAt: "asc" }], select: { id: true, label: true, phone: true } }),
    prisma.crisisPlan.findFirst({ select: { adoptedAt: true, adoptedByName: true, adoptedBy: { select: { name: true } } } }),
  ]);
  return { saved: new Map(routines.map((r) => [r.key, r.steps])), contacts, adoptedAt: plan?.adoptedAt ?? null, adoptedBy: plan?.adoptedBy?.name ?? plan?.adoptedByName ?? "" };
}

/** Läget: inte fastställd, eller när planen ska gås igenom nästa gång. */
export async function crisisState(warnDays: number, today = todayIso()): Promise<PlanState> {
  const plan = await prisma.crisisPlan.findFirst({ select: { adoptedAt: true } });
  return planState(plan?.adoptedAt ? todayIso(plan.adoptedAt) : null, today, warnDays);
}
