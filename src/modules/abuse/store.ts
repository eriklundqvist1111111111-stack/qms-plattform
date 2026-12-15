/**
 * Modulen ur databasen. Allt går genom spärren (src/core/db.ts), så bara den aktuella enhetens ärenden och
 * plan syns. Vem som får se ärendena avgörs av sidorna: bara den ansvariga.
 */
import "server-only";
import { todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { caseSourceKey, dueOf, isLate, planState, QR_MAX_PER_10_MIN, SOURCE, stageOf, type PlanState, type Stage } from "./rules";

export { warnDaysFor } from "@/core/unit-store";

type Row = Awaited<ReturnType<typeof rows>>[number];

function rows(where: object) {
  return prisma.abuseCase.findMany({ where, orderBy: { number: "desc" }, include: { reporter: { select: { name: true } }, closedBy: { select: { name: true } } } });
}

export type LoadedCase = Omit<Row, "reporter" | "closedBy"> & { stage: Stage; due: Date | null; late: boolean; reporter: string; closer: string };

function loaded(c: Row, now: Date): LoadedCase {
  const { reporter, closedBy, ...rest } = c;
  return { ...rest, stage: stageOf(c), due: dueOf(c), late: isLate(c, now), reporter: reporter?.name ?? c.reporterName, closer: closedBy?.name ?? c.closedByName };
}

/** Ärendena, de senaste först. Utan `all` bara de öppna. */
export async function loadCases(opts: { all?: boolean } = {}, now = new Date()): Promise<LoadedCase[]> {
  return (await rows(opts.all ? {} : { closedAt: null })).map((c) => loaded(c, now));
}

export async function loadCase(id: string, now = new Date()) {
  const row = (await rows({ id }))[0];
  if (!row) return null;
  const actions = await prisma.action.findMany({ where: { source: SOURCE, sourceKey: caseSourceKey(id) }, orderBy: { createdAt: "asc" }, select: { id: true, title: true, doneAt: true } });
  return { ...loaded(row, now), actions };
}

/** Hur många ärenden som är öppna, och hur många av dem som är försenade. Inga texter. */
export async function openCounts(now = new Date()): Promise<{ n: number; late: number }> {
  const open = await prisma.abuseCase.findMany({ where: { closedAt: null }, select: { serious: true, byStaff: true, dueFrom: true, principalAt: true, investigatedAt: true, closedAt: true } });
  return { n: open.length, late: open.filter((c) => isLate(c, now)).length };
}

/** Hur många ärenden som har rapporterats sedan en tidpunkt. */
export async function countSince(since: Date): Promise<number> {
  return prisma.abuseCase.count({ where: { createdAt: { gte: since } } });
}

/** Ärendena under en period, de äldsta först, utan texter. Till revisionsmappen. */
export async function casesBetween(range: { gte: Date; lt: Date }, now = new Date()) {
  const list = await prisma.abuseCase.findMany({
    where: { createdAt: range }, orderBy: { number: "asc" },
    select: { number: true, serious: true, byStaff: true, dueFrom: true, principalAt: true, investigatedAt: true, found: true, closedAt: true, createdAt: true },
  });
  return list.map((c) => ({ ...c, stage: stageOf(c), late: isLate(c, now) }));
}

/** Planen som den är sparad, eller null om ingen del är påbörjad. */
export async function loadPlan() {
  return prisma.abusePlan.findFirst({ include: { adoptedBy: { select: { name: true } } } });
}

export async function planStatus(warnDays: number, today = todayIso()): Promise<PlanState> {
  const plan = await prisma.abusePlan.findFirst({ select: { adoptedAt: true } });
  return planState(plan?.adoptedAt ? todayIso(plan.adoptedAt) : null, today, warnDays);
}

/** Platserna, till valet i rapporten i appen. */
export async function loadPlaces(): Promise<{ id: string; name: string }[]> {
  return prisma.place.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } });
}

/** Har det kommit in för många rapporter via QR-koden på kort tid? Ett skydd mot att sidan missbrukas. */
export async function tooManyQrCases(now = new Date()): Promise<boolean> {
  return (await prisma.abuseCase.count({ where: { source: "qr", createdAt: { gte: new Date(now.getTime() - 10 * 60_000) } } })) >= QR_MAX_PER_10_MIN;
}
