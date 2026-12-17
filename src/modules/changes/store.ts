/** Ändringarna ur databasen. Allt går genom spärren (src/core/db.ts), så bara enhetens egna syns. */
import "server-only";
import { prisma } from "@/core/db";
import { byName } from "@/core/sort";
import { OPEN_STAGES, SOURCE } from "./rules";

/** Listan: det som pågår först (förslag, väntar, genomförs), de nyaste överst. */
export async function loadChanges(all: boolean) {
  return prisma.change.findMany({
    where: all ? {} : { stage: { in: OPEN_STAGES } },
    orderBy: { number: "desc" },
    select: { id: true, number: true, title: true, stage: true, plannedAt: true, followUpAt: true, proposedByName: true, responsible: { select: { name: true } } },
  });
}

export async function loadChange(id: string) {
  return prisma.change.findFirst({ where: { id }, include: { responsible: { select: { name: true } } } });
}

/** Åtgärderna som kom från ändringens bedömning. */
export async function changeActions(changeId: string) {
  return prisma.action.findMany({ where: { source: SOURCE, sourceKey: { startsWith: `${changeId}:` } }, orderBy: { createdAt: "asc" }, select: { id: true, title: true, doneAt: true, sourceKey: true } });
}

/** Hur många som väntar i varje läge. */
export async function counts() {
  const rows = await prisma.change.groupBy({ by: ["stage"], _count: { _all: true } });
  const of = (stage: string) => rows.find((r) => r.stage === stage)?._count._all ?? 0;
  return { proposed: of("proposed"), assessed: of("assessed"), doing: of("doing"), followup: of("followup"), closed: of("closed"), rejected: of("rejected") };
}

/** De som kan hålla i en ändring: alla som arbetar på enheten. */
export async function loadPeople() {
  return byName(await prisma.user.findMany({ where: { active: true, readLink: null, role: { not: "READER" } }, select: { id: true, name: true } }));
}

/** Finns det någon annan ansvarig som kan godkänna? */
export async function adminCount() {
  return prisma.user.count({ where: { active: true, role: "ADMIN" } });
}

/** Uppföljningar som väntar, med dagen, till Året och påminnelserna. De som kommer först överst. */
export async function followUps() {
  return prisma.change.findMany({ where: { stage: "followup", followUpAt: { not: null } }, orderBy: { followUpAt: "asc" }, select: { id: true, number: true, title: true, followUpAt: true, responsibleId: true, responsible: { select: { name: true } } } });
}

/** Ändringar som genomförs där allt i handlingsplanen är klart: de väntar på att markeras som genomförda. */
export async function readyToFinish() {
  const doing = await prisma.change.findMany({ where: { stage: "doing" }, orderBy: { number: "asc" }, select: { id: true, number: true, title: true, responsibleId: true } });
  if (doing.length === 0) return [];
  const open = await prisma.action.findMany({ where: { source: SOURCE, doneAt: null }, select: { sourceKey: true } });
  const busy = new Set(open.map((a) => a.sourceKey?.split(":")[0]));
  return doing.filter((c) => !busy.has(c.id));
}

/** Ändringarna som var aktuella under en period, till revisionsmappen: de som kom in då, och de som fortfarande pågår. */
export async function changesBetween(range: { gte: Date; lt: Date }) {
  return prisma.change.findMany({ where: { OR: [{ createdAt: range }, { stage: { in: OPEN_STAGES } }, { closedAt: range }] }, orderBy: { number: "asc" }, include: { responsible: { select: { name: true } } } });
}
