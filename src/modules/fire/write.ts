/**
 * Sparar i brandskyddet: delarna i "Så har vi det" och utrymningsövningarna. Körs i en ändring (`asUser`)
 * för enheten. Ligger för sig, utan något som bara går att köra i appen, så att demon kan använda det.
 */
import type { Db } from "@/core/audit";
import { fromIso } from "@/core/dates";
import { fmt, type Lang } from "@/core/i18n";
import { messages } from "./messages";
import { ACTION_DAYS, drillSourceKey, SOURCE, type DrillInput } from "./rules";

type InfoFields = Partial<{ owner: string; ownerNote: string; landlord: string; leadName: string; equipment: string; assembly: string; rules: string; trainingAt: Date; trainingNote: string }>;

/** Sparar en del av "Så har vi det". Det som inte har ändrats sparas inte om. */
export async function saveInfo(db: Db, fields: InfoFields): Promise<void> {
  const info = await db.fireInfo.findFirst();
  if (!info) return void (await db.fireInfo.create({ data: fields }));
  const same = (Object.keys(fields) as (keyof InfoFields)[]).every((k) => {
    const a = info[k];
    const b = fields[k];
    return a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;
  });
  if (!same) await db.fireInfo.update({ where: { id: info.id }, data: fields });
}

/**
 * Sparar en utrymningsövning. Skrivs en åtgärd in hamnar den i handlingsplanen, med den som registrerade
 * övningen som ansvarig.
 */
export async function saveDrill(db: Db, by: { id: string; name: string; lang: Lang }, input: DrillInput, now = new Date()): Promise<{ id: string }> {
  const m = messages[by.lang];
  const drill = await db.fireDrill.create({
    data: {
      heldAt: fromIso(input.heldAt), people: input.people, seconds: input.seconds, scenario: input.scenario, checks: input.checks, wentWell: input.wentWell, improve: input.improve,
      nextAt: fromIso(input.nextAt), doneById: by.id, doneByName: by.name,
    },
    select: { id: true },
  });
  if (input.actionTitle) {
    const due = new Date(now);
    due.setHours(12, 0, 0, 0);
    due.setDate(due.getDate() + ACTION_DAYS);
    await db.action.create({ data: { title: input.actionTitle, why: input.improve || fmt(m.actionWhy, { day: input.heldAt }), source: SOURCE, sourceKey: drillSourceKey(drill.id), priority: 2, responsibleId: by.id, dueDate: due } });
  }
  return drill;
}
