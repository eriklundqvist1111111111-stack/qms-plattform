/**
 * Sparar företagets egna bedömningar av krav, och åtgärden för en brist. Körs i en ändring (`asUser`) för
 * enheten. Ligger för sig, utan något som bara går att köra i appen, så att demon kan använda det.
 */
import type { Prisma } from "@prisma/client";
import type { Db } from "@/core/audit";
import { fromIso } from "@/core/dates";
import { fmt, type Lang } from "@/core/i18n";
import type { Requirement, RequirementList } from "./content";
import { messages } from "./messages";
import { DECISION_DAYS, type ReviewPoint } from "./review";
import { ACTION_DAYS, requirementSourceKey, SOURCE, type JudgeInput } from "./rules";

type By = { id: string; name: string };

/**
 * En egen bedömning av ett krav: en rad per krav, som ändras när bedömningen görs om. Samma bedömning en
 * gång till sparas inte om (den förra dagen står kvar).
 */
export async function saveJudgement(db: Db, by: By, listKey: string, reqKey: string, input: JudgeInput, now = new Date()): Promise<void> {
  const row = await db.requirementJudgement.findFirst({ where: { listKey, reqKey } });
  if (!row) return void (await db.requirementJudgement.create({ data: { listKey, reqKey, status: input.status, note: input.note, judgedAt: now, judgedById: by.id, judgedByName: by.name } }));
  if (row.status === input.status && row.note === input.note) return;
  await db.requirementJudgement.update({ where: { id: row.id }, data: { status: input.status, note: input.note, judgedAt: now, judgedById: by.id, judgedByName: by.name } });
}

/** Tar bort den egna bedömningen: då gäller appens underlag. Den står kvar i ändringsloggen. */
export async function removeJudgement(db: Db, listKey: string, reqKey: string): Promise<void> {
  await db.requirementJudgement.deleteMany({ where: { listKey, reqKey } });
}

/**
 * Sparar vilka listor enheten använder, i listornas egen ordning. Bara nycklar som finns sparas. Samma val
 * en gång till sparas inte om.
 */
export async function saveLists(db: Db, all: { key: string }[], chosen: string[]): Promise<void> {
  const lists = all.map((l) => l.key).filter((k) => chosen.includes(k));
  const row = await db.complianceSettings.findFirst();
  if (!row) return void (await db.complianceSettings.create({ data: { lists } }));
  if (row.lists.join() !== lists.join()) await db.complianceSettings.update({ where: { id: row.id }, data: { lists } });
}

/**
 * Lägger kravet i handlingsplanen, med den som gör det som ansvarig. Finns redan en öppen åtgärd för
 * kravet händer inget. Svarar med åtgärdens id.
 */
export async function addToPlan(db: Db, by: By & { lang: Lang }, list: RequirementList, req: Requirement, note: string, now = new Date()): Promise<string> {
  const m = messages[by.lang];
  const sourceKey = requirementSourceKey(req.key);
  const open = await db.action.findFirst({ where: { source: SOURCE, sourceKey, doneAt: null }, select: { id: true } });
  if (open) return open.id;
  const due = new Date(now);
  due.setHours(12, 0, 0, 0);
  due.setDate(due.getDate() + ACTION_DAYS);
  const title = fmt(m.actionTitle, { text: req.text[by.lang] });
  const why = [note, fmt(m.actionWhy, { list: list.name[by.lang], ref: req.ref })].filter(Boolean).join(" ");
  return (await db.action.create({ data: { title: title.length > 200 ? `${title.slice(0, 199)}…` : title, why, source: SOURCE, sourceKey, priority: 2, responsibleId: by.id, dueDate: due }, select: { id: true } })).id;
}

/** En punkt som den ska sparas: rubriken och siffrorna kommer från servern, anteckningen och besluten från formuläret. */
export type ReviewPointInput = { key: string; title: string; figures: string[]; note: string; decisions: string[] };
export type ReviewInput = { heldAt: string; attendees: string; conclusion: string; points: ReviewPointInput[] };

/** Nyckeln för åtgärden från ett beslut: genomgångens dag, punkten och beslutets nummer. */
export function decisionSourceKey(heldAt: string, pointKey: string, n: number): string {
  return `review:${heldAt}:${pointKey}:${n}`;
}

/**
 * Sparar ledningens genomgång som ett protokoll, som sedan aldrig ändras. Varje beslut blir en åtgärd i
 * handlingsplanen, med den som skrev protokollet som ansvarig.
 */
export async function saveManagementReview(db: Db, by: By & { lang: Lang }, input: ReviewInput, now = new Date()): Promise<{ id: string }> {
  const m = messages[by.lang];
  const due = new Date(now);
  due.setHours(12, 0, 0, 0);
  due.setDate(due.getDate() + DECISION_DAYS);
  const points: ReviewPoint[] = [];
  for (const p of input.points) {
    const decisions: ReviewPoint["decisions"] = [];
    for (const [i, title] of p.decisions.entries()) {
      const action = await db.action.create({
        data: { title, why: fmt(m.reviewActionWhy, { day: input.heldAt, point: p.title }), source: SOURCE, sourceKey: decisionSourceKey(input.heldAt, p.key, i + 1), priority: 2, responsibleId: by.id, dueDate: due },
        select: { id: true },
      });
      decisions.push({ title, actionId: action.id });
    }
    points.push({ key: p.key, title: p.title, figures: p.figures, note: p.note, decisions });
  }
  return db.managementReview.create({
    data: { heldAt: fromIso(input.heldAt), attendees: input.attendees, conclusion: input.conclusion, doneById: by.id, doneByName: by.name, points: points as unknown as Prisma.InputJsonValue },
    select: { id: true },
  });
}
