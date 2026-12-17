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
    select: { id: true, number: true, title: true, stage: true, plannedAt: true, proposedByName: true, responsible: { select: { name: true } } },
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
  return { proposed: of("proposed"), assessed: of("assessed"), doing: of("doing"), rejected: of("rejected") };
}

/** De som kan hålla i en ändring: alla som arbetar på enheten. */
export async function loadPeople() {
  return byName(await prisma.user.findMany({ where: { active: true, readLink: null, role: { not: "READER" } }, select: { id: true, name: true } }));
}

/** Finns det någon annan ansvarig som kan godkänna? */
export async function adminCount() {
  return prisma.user.count({ where: { active: true, role: "ADMIN" } });
}
