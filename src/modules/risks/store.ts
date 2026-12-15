/**
 * Riskbedömningen ur databasen: raderna, åtgärderna och genomgångarna. Allt går genom spärren
 * (src/core/db.ts), så bara den aktuella enhetens bedömning syns.
 */
import "server-only";
import { todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import type { RiskArea } from "./content";
import { areaStatus, countLevels, reviewStatus, SOURCE, unanswered } from "./rules";

export { warnDaysFor } from "@/core/unit-store";

export type RiskAction = { title: string; dueDate: Date | null; doneAt: Date | null; responsible: string | null };

/** Allt som riskbedömningens sidor visar. */
export async function loadRisks(areas: RiskArea[]) {
  const [rows, actions, people, reviews] = await Promise.all([
    prisma.risk.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.action.findMany({ where: { source: SOURCE }, select: { sourceKey: true, title: true, dueDate: true, doneAt: true, responsible: { select: { name: true } } }, orderBy: { createdAt: "asc" } }),
    prisma.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.riskReview.findMany({ orderBy: { doneAt: "desc" }, take: 10 }),
  ]);
  const byKey = new Map(rows.flatMap((r) => (r.questionKey ? [[r.questionKey, r] as const] : [])));
  const own = rows.filter((r) => !r.questionKey);
  // Åtgärden som visas vid en risk: den öppna om det finns en, annars den senast klara.
  const actionBySource = new Map<string, RiskAction>();
  for (const a of actions) {
    if (!a.sourceKey) continue;
    const seen = actionBySource.get(a.sourceKey);
    if (!seen || !a.doneAt || seen.doneAt) actionBySource.set(a.sourceKey, { title: a.title, dueDate: a.dueDate, doneAt: a.doneAt, responsible: a.responsible?.name ?? null });
  }
  // Bara de frågor som finns i paketet räknas: en fråga som har tagits bort ur paketet syns inte.
  const known = new Set(areas.flatMap((a) => a.questions.map((q) => q.key)));
  const counted = rows.filter((r) => !r.questionKey || known.has(r.questionKey));
  return {
    byKey, own, actionBySource, people, reviews,
    areas: areas.map((a) => areaStatus(a, byKey)),
    levels: countLevels(counted),
    total: known.size,
    left: unanswered(areas, byKey),
  };
}

/** Läget för riskbedömningen i korthet, till översikten, menyn, Året och guiden. */
export async function riskState(areas: RiskArea[], warnDays: number, today = todayIso()) {
  const [last, answered] = await Promise.all([
    prisma.riskReview.findFirst({ orderBy: { doneAt: "desc" }, select: { doneAt: true } }),
    prisma.risk.findMany({ where: { questionKey: { not: null } }, select: { questionKey: true } }),
  ]);
  const byKey = new Map(answered.map((r) => [r.questionKey!, true]));
  const total = areas.reduce((n, a) => n + a.questions.length, 0);
  return { review: last ? reviewStatus(todayIso(last.doneAt), today, warnDays) : null, left: unanswered(areas, byKey), total, started: answered.length > 0 };
}
