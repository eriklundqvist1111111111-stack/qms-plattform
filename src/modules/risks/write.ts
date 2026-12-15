/**
 * Sparar i riskbedömningen: ett svar, en egen risk, en genomgång. Körs i en ändring (`asUser`) för
 * enheten. Ligger för sig, utan något som bara går att köra i appen, så att demon kan använda det.
 */
import type { Db } from "@/core/audit";
import { fromIso } from "@/core/dates";
import { fmt, type Lang } from "@/core/i18n";
import { messages } from "./messages";
import { answerLabel, countLevels, PRIORITY, riskSourceKey, SOURCE, type RiskInput } from "./rules";

/** En av paketets frågor, en egen risk som finns, eller en ny egen risk. */
export type Target = { questionKey: string } | { riskId: string } | { title: string };

/** Den öppna åtgärden för en risk, om det finns en. */
export function openRiskAction(db: Db, riskId: string) {
  return db.action.findFirst({ where: { source: SOURCE, sourceKey: riskSourceKey(riskId), doneAt: null }, select: { id: true, title: true, dueDate: true } });
}

/**
 * Sparar bedömningen. Nej sparar sannolikhet och konsekvens och kan lägga en åtgärd i handlingsplanen;
 * Ja och Gäller inte oss bockar av en öppen åtgärd. Svarar med radens id, eller varför det inte gick.
 */
export async function saveRisk(db: Db, by: { id: string; lang: Lang }, target: Target, input: RiskInput, now = new Date()): Promise<{ id: string } | "gone" | "responsible"> {
  const m = messages[by.lang];
  // Ansvarig måste vara en aktiv användare på enheten (spärren ser till att den är på enheten).
  if (input.action && !(await db.user.findFirst({ where: { id: input.action.responsibleId, active: true }, select: { id: true } }))) return "responsible";
  const data = { answer: input.answer, probability: input.probability, consequence: input.consequence, note: input.note };
  const existing =
    "questionKey" in target ? await db.risk.findFirst({ where: { questionKey: target.questionKey } })
    : "riskId" in target ? await db.risk.findFirst({ where: { id: target.riskId, questionKey: null } })
    : null;
  if ("riskId" in target && !existing) return "gone";
  let id: string;
  if (!existing) {
    id = (await db.risk.create({ data: { ...("questionKey" in target ? { questionKey: target.questionKey } : "title" in target ? { title: target.title } : {}), ...data, answeredById: by.id }, select: { id: true } })).id;
  } else {
    id = existing.id;
    // Samma bedömning en gång till sparas inte om: annars får ändringsloggen en rad där inget har ändrats.
    const same = existing.answer === data.answer && existing.probability === data.probability && existing.consequence === data.consequence && existing.note === data.note;
    if (!same) await db.risk.update({ where: { id }, data: { ...data, answeredById: by.id } });
  }
  const open = await openRiskAction(db, id);
  if (input.answer !== "NO") {
    if (open) await db.action.update({ where: { id: open.id }, data: { doneAt: now, doneById: by.id, doneComment: fmt(m.doneByAnswer, { answer: answerLabel(input.answer, m) }) } });
  } else if (!open && input.action && input.level) {
    await db.action.create({
      data: {
        title: input.action.title, why: input.note || m.actionWhy, source: SOURCE, sourceKey: riskSourceKey(id), priority: PRIORITY[input.level],
        responsibleId: input.action.responsibleId, dueDate: fromIso(input.action.dueDate),
      },
    });
  }
  return { id };
}

/** Tar bort en egen risk och dess öppna åtgärd. Klara åtgärder ligger kvar i handlingsplanen som historik. */
export async function deleteOwnRisk(db: Db, riskId: string): Promise<boolean> {
  const n = await db.risk.deleteMany({ where: { id: riskId, questionKey: null } });
  if (n.count) await db.action.deleteMany({ where: { source: SOURCE, sourceKey: riskSourceKey(riskId), doneAt: null } });
  return n.count > 0;
}

/**
 * Riskbedömningen är genomgången: en rad med läget just nu. `keys` är paketets frågor som gäller, och
 * alla ska vara besvarade. Svarar hur många som saknas, eller den nya radens id.
 */
export async function completeReview(db: Db, by: { id: string; name: string }, keys: string[], note: string, now = new Date()): Promise<{ id: string } | { missing: number }> {
  const rows = await db.risk.findMany({ select: { questionKey: true, answer: true, probability: true, consequence: true } });
  const answered = new Set(rows.map((r) => r.questionKey));
  const missing = keys.filter((k) => !answered.has(k)).length;
  if (missing) return { missing };
  const n = countLevels(rows);
  return db.riskReview.create({ data: { doneAt: now, doneById: by.id, doneByName: by.name, note, high: n.HIGH, medium: n.MEDIUM, low: n.LOW }, select: { id: true } });
}
