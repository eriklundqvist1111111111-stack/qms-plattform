/**
 * Arbetsmiljömodulen ur databasen. Allt går genom spärren (src/core/db.ts), så bara den aktuella enhetens
 * policy, skyddsombud, fördelningar och uppföljningar syns.
 */
import "server-only";
import { todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { isOverdue } from "@/core/format";
import { dueStatus, repKnown, SOURCE } from "./rules";

export { warnDaysFor } from "@/core/unit-store";

/** Allt som modulens sidor visar. */
export async function loadWorkEnv() {
  const [policy, rep, assignments, reviews, people, reps] = await Promise.all([
    prisma.workPolicy.findFirst(),
    prisma.safetyRep.findFirst(),
    prisma.taskAssignment.findMany({ orderBy: [{ endedAt: { sort: "asc", nulls: "first" } }, { validFrom: "asc" }, { createdAt: "asc" }] }),
    prisma.annualReview.findMany({ orderBy: { doneAt: "desc" }, take: 10 }),
    prisma.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.user.findMany({ where: { active: true, role: "SAFETY_REP" }, select: { name: true }, orderBy: { name: "asc" } }),
  ]);
  return { policy, rep, assignments, reviews, people, repUsers: reps.map((r) => r.name) };
}

/** Handlingsplanen det senaste året, till den årliga uppföljningen: klara, öppna och försenade åtgärder. */
export async function yearNumbers(now = new Date()) {
  const since = new Date(now.getTime() - 365 * 86_400_000);
  const [done, open] = await Promise.all([
    prisma.action.count({ where: { doneAt: { gte: since } } }),
    prisma.action.findMany({ where: { doneAt: null }, select: { dueDate: true } }),
  ]);
  return { done, open: open.length, late: open.filter((a) => isOverdue(a.dueDate, now)).length };
}

/** Läget i korthet, till översikten, menyn, Året, påminnelserna och guiden. */
export async function workEnvState(warnDays: number, today = todayIso()) {
  const [policy, rep, review, active, reps] = await Promise.all([
    prisma.workPolicy.findFirst({ select: { adoptedAt: true } }),
    prisma.safetyRep.findFirst({ select: { kind: true, name: true } }),
    prisma.annualReview.findFirst({ orderBy: { doneAt: "desc" }, select: { doneAt: true } }),
    prisma.taskAssignment.findMany({ where: { endedAt: null }, select: { id: true, assigneeId: true, assigneeName: true, acknowledgedAt: true } }),
    prisma.user.count({ where: { active: true, role: "SAFETY_REP" } }),
  ]);
  return {
    policy: policy?.adoptedAt ? dueStatus(todayIso(policy.adoptedAt), today, warnDays) : null,
    review: review ? dueStatus(todayIso(review.doneAt), today, warnDays) : null,
    assignments: active.length,
    waiting: active.filter((a) => a.assigneeId && !a.acknowledgedAt),
    rep: repKnown(rep) || reps > 0,
  };
}

export { SOURCE };
