/**
 * Brandskyddet ur databasen. Allt går genom spärren (src/core/db.ts), så bara den aktuella enhetens
 * uppgifter och övningar syns.
 */
import "server-only";
import { toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { dueStatus, SOURCE, trainingDue } from "./rules";

export { warnDaysFor } from "@/core/unit-store";

/** Allt som modulens sidor visar. */
export async function loadFire() {
  const [info, drills, actions] = await Promise.all([
    prisma.fireInfo.findFirst(),
    prisma.fireDrill.findMany({ orderBy: [{ heldAt: "desc" }, { createdAt: "desc" }], take: 20 }),
    prisma.action.findMany({ where: { source: SOURCE }, select: { id: true, sourceKey: true, title: true, doneAt: true } }),
  ]);
  return { info, drills, actionBySource: new Map(actions.flatMap((a) => (a.sourceKey ? [[a.sourceKey, a] as const] : []))) };
}

/** De två datum som kommer: nästa övning och nästa utbildning. Till översikten, menyn, Året och påminnelserna. */
export async function fireDates(warnDays: number, today = todayIso()) {
  const [info, drill] = await Promise.all([
    prisma.fireInfo.findFirst({ select: { trainingAt: true } }),
    prisma.fireDrill.findFirst({ orderBy: [{ heldAt: "desc" }, { createdAt: "desc" }], select: { nextAt: true } }),
  ]);
  return {
    drill: drill ? dueStatus(toIso(drill.nextAt), today, warnDays) : null,
    training: info?.trainingAt ? dueStatus(trainingDue(toIso(info.trainingAt)), today, warnDays) : null,
  };
}
