/**
 * Sparar i arbetsmiljömodulen: policyn, skyddsombudet, uppgiftsfördelningen och den årliga uppföljningen.
 * Körs i en ändring (`asUser`) för enheten. Ligger för sig, utan något som bara går att köra i appen, så
 * att demon kan använda det.
 */
import type { Prisma } from "@prisma/client";
import type { Db } from "@/core/audit";
import { fromIso, todayIso } from "@/core/dates";
import { fmt, type Lang } from "@/core/i18n";
import type { PolicyPart, ReviewPoint } from "./content";
import { messages } from "./messages";
import { ACTION_DAYS, canAdopt, SOURCE, type AssignmentInput, type RepKind, type ReviewResult } from "./rules";

type By = { id: string; name: string };

/** Sparar texten i en del av policyn och om den är klar. En fastställd policy måste öppnas först. */
export async function savePolicyPart(db: Db, parts: PolicyPart[], input: { key: string; text: string; done: boolean }): Promise<"ok" | "unknown" | "locked"> {
  if (!parts.some((p) => p.key === input.key)) return "unknown";
  const policy = await db.workPolicy.findFirst();
  if (policy?.adoptedAt) return "locked";
  const before = (policy?.content ?? {}) as Record<string, string>;
  const done = new Set(policy?.doneParts ?? []);
  if (input.done) done.add(input.key);
  else done.delete(input.key);
  // Delarna sparas i policyns ordning, så att listan ser likadan ut hur man än kom dit.
  const doneParts = parts.map((p) => p.key).filter((k) => done.has(k));
  if (!policy) await db.workPolicy.create({ data: { content: { [input.key]: input.text }, doneParts } });
  // Samma text och samma läge sparas inte om: annars får ändringsloggen en rad där inget har ändrats.
  else if (before[input.key] !== input.text || doneParts.join() !== policy.doneParts.join()) await db.workPolicy.update({ where: { id: policy.id }, data: { content: { ...before, [input.key]: input.text }, doneParts } });
  return "ok";
}

/** Fastställer policyn. Alla delar ska vara klara. */
export async function adoptPolicy(db: Db, by: By, parts: PolicyPart[], now = new Date()): Promise<"ok" | "parts"> {
  const policy = await db.workPolicy.findFirst();
  if (!policy || !canAdopt(parts, policy.doneParts)) return "parts";
  if (!policy.adoptedAt) await db.workPolicy.update({ where: { id: policy.id }, data: { adoptedAt: now, adoptedById: by.id, adoptedByName: by.name } });
  return "ok";
}

/** Öppnar en fastställd policy för ändring. */
export async function reopenPolicy(db: Db): Promise<void> {
  await db.workPolicy.updateMany({ where: { adoptedAt: { not: null } }, data: { adoptedAt: null, adoptedById: null, adoptedByName: "" } });
}

export async function saveRep(db: Db, input: { kind: RepKind; name: string; contact: string }): Promise<void> {
  const rep = await db.safetyRep.findFirst();
  if (!rep) await db.safetyRep.create({ data: input });
  else if (rep.kind !== input.kind || rep.name !== input.name || rep.contact !== input.contact) await db.safetyRep.update({ where: { id: rep.id }, data: input });
}

/**
 * En ny fördelning av uppgifter. Väljs en person i appen måste hen vara aktiv på enheten (spärren gäller),
 * och namnet tas därifrån. Personen kvitterar sedan själv.
 */
export async function saveAssignment(db: Db, input: AssignmentInput): Promise<{ id: string } | "gone"> {
  const user = input.assigneeId ? await db.user.findFirst({ where: { id: input.assigneeId, active: true }, select: { id: true, name: true } }) : null;
  if (input.assigneeId && !user) return "gone";
  return db.taskAssignment.create({
    data: {
      assigneeId: user?.id ?? null, assigneeName: user?.name ?? input.assigneeName, assigneeRole: input.assigneeRole, assignedBy: input.assignedBy, area: input.area,
      tasks: input.tasks, otherTasks: input.otherTasks, validFrom: fromIso(input.validFrom),
    },
    select: { id: true },
  });
}

/** Personen kvitterar sin fördelning. Bara den som fick uppgifterna kan göra det, och bara en gång. */
export async function acknowledgeAssignment(db: Db, userId: string, id: string, now = new Date()): Promise<boolean> {
  return (await db.taskAssignment.updateMany({ where: { id, assigneeId: userId, endedAt: null, acknowledgedAt: null }, data: { acknowledgedAt: now } })).count > 0;
}

/** Fördelningen gäller inte längre. Raden finns kvar. */
export async function endAssignment(db: Db, id: string, now = new Date()): Promise<boolean> {
  return (await db.taskAssignment.updateMany({ where: { id, endedAt: null }, data: { endedAt: now } })).count > 0;
}

/** Nyckeln för åtgärden från en punkt i uppföljningen: högst en öppen per punkt. */
export function reviewSourceKey(pointKey: string): string {
  return `review:${pointKey}`;
}

/**
 * Sparar den årliga uppföljningen. En brist blir en åtgärd i handlingsplanen, med den som gjorde
 * uppföljningen som ansvarig. Finns redan en öppen åtgärd för punkten (från förra gången) pekar raden på den.
 */
export async function saveReview(db: Db, by: By & { lang: Lang }, points: ReviewPoint[], results: ReviewResult[], note: string, now = new Date()): Promise<{ id: string }> {
  const m = messages[by.lang];
  const due = new Date(now);
  due.setHours(12, 0, 0, 0);
  due.setDate(due.getDate() + ACTION_DAYS);
  const rows: ReviewResult[] = [];
  for (const r of results) {
    const point = points.find((p) => p.key === r.key);
    if (r.result !== "issue" || !point) {
      rows.push(r);
      continue;
    }
    const open = await db.action.findFirst({ where: { source: SOURCE, sourceKey: reviewSourceKey(r.key), doneAt: null }, select: { id: true, title: true } });
    const action = open ?? (await db.action.create({ data: { title: point.action[by.lang], why: r.note || fmt(m.actionWhy, { day: todayIso(now) }), source: SOURCE, sourceKey: reviewSourceKey(r.key), priority: 2, responsibleId: by.id, dueDate: due }, select: { id: true, title: true } }));
    rows.push({ ...r, action });
  }
  return db.annualReview.create({ data: { doneAt: now, doneById: by.id, doneByName: by.name, note, results: rows as unknown as Prisma.InputJsonValue }, select: { id: true } });
}
