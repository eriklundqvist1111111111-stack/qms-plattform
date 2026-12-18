/**
 * Sparar i utrustningsregistret: utrustningen, det som görs regelbundet och tillfällena. Körs i en ändring
 * (`asUser`) för enheten. Ligger för sig, utan något som bara går att köra i appen, så att demon kan
 * använda det.
 */
import type { Db } from "@/core/audit";
import { releaseFiles } from "@/core/stored-file-rows";
import { fromIso } from "@/core/dates";
import { fmt, type Lang } from "@/core/i18n";
import { messages } from "./messages";
import { ACTION_DAYS, everyOf, label, nextFor, recordSourceKey, SOURCE, type CheckEdit, type CheckInput, type EquipmentInput, type RecordInput, type Result } from "./rules";

/** Den ansvariga och platsen måste finnas på enheten (spärren ser till att de är på enheten). */
async function refs(db: Db, input: EquipmentInput): Promise<{ ownerId: string | null; placeId: string | null } | "user" | "place"> {
  const owner = input.ownerId ? await db.user.findFirst({ where: { id: input.ownerId, active: true }, select: { id: true } }) : null;
  if (input.ownerId && !owner) return "user";
  const place = input.placeId ? await db.place.findFirst({ where: { id: input.placeId, active: true }, select: { id: true } }) : null;
  if (input.placeId && !place) return "place";
  return { ownerId: owner?.id ?? null, placeId: place?.id ?? null };
}

/** Samma namn med samma märkning kan inte finnas två gånger. */
async function taken(db: Db, input: EquipmentInput, except?: string): Promise<boolean> {
  return !!(await db.equipment.findFirst({ where: { ...(except ? { id: { not: except } } : {}), name: { equals: input.name, mode: "insensitive" }, tag: { equals: input.tag, mode: "insensitive" } }, select: { id: true } }));
}

export async function createEquipment(db: Db, input: EquipmentInput): Promise<{ id: string } | "used" | "user" | "place"> {
  const r = await refs(db, input);
  if (typeof r === "string") return r;
  // Namnet kontrolleras först: ett fel mitt i en ändring avbryter hela ändringen.
  if (await taken(db, input)) return "used";
  return db.equipment.create({ data: { name: input.name, tag: input.tag, note: input.note, maker: input.maker, model: input.model, serial: input.serial, ...r }, select: { id: true } });
}

export async function updateEquipment(db: Db, id: string, input: EquipmentInput): Promise<"ok" | "used" | "user" | "place" | "gone"> {
  const r = await refs(db, input);
  if (typeof r === "string") return r;
  const row = await db.equipment.findFirst({ where: { id } });
  if (!row) return "gone";
  if (await taken(db, input, id)) return "used";
  const next = { name: input.name, tag: input.tag, note: input.note, maker: input.maker, model: input.model, serial: input.serial, ...r };
  // Det som inte har ändrats sparas inte om.
  if ((Object.keys(next) as (keyof typeof next)[]).every((k) => row[k] === next[k])) return "ok";
  await db.equipment.update({ where: { id }, data: next });
  if (label(row) !== label(next)) {
    // Namnet står också på det som görs regelbundet och på tillfällena, så att ändringsloggen går att läsa.
    await db.equipmentCheck.updateMany({ where: { equipmentId: id }, data: { equipmentName: label(next) } });
    await db.equipmentRecord.updateMany({ where: { check: { equipmentId: id } }, data: { equipmentName: label(next) } });
  }
  return "ok";
}

export async function setEquipmentActive(db: Db, id: string, active: boolean): Promise<void> {
  await db.equipment.updateMany({ where: { id, active: !active }, data: { active } });
}

type By = { id: string; name: string; lang: Lang };

/**
 * Lägger till något som ska göras regelbundet. Står det när det gjordes senast sparas det som ett första
 * tillfälle, så att nästa datum räknas därifrån.
 */
export async function addCheck(db: Db, by: By, equipmentId: string, input: CheckInput): Promise<{ id: string } | "gone"> {
  const eq = await db.equipment.findFirst({ where: { id: equipmentId, active: true }, select: { id: true, name: true, tag: true } });
  if (!eq) return "gone";
  const check = await db.equipmentCheck.create({ data: { equipmentId: eq.id, equipmentName: label(eq), name: input.name, months: input.months, every: input.every, blocks: input.blocks }, select: { id: true } });
  if (input.lastAt) {
    const nextAt = nextFor(input.lastAt, input.months, "ok", "", input.every);
    await db.equipmentRecord.create({ data: { checkId: check.id, equipmentName: label(eq), checkName: input.name, doneAt: fromIso(input.lastAt), result: "ok", nextAt: nextAt ? fromIso(nextAt) : null, doneById: by.id, doneByName: by.name } });
  }
  return check;
}

/** Ändrar namnet, intervallet eller spärren. Ett nytt intervall gäller från nästa tillfälle. */
export async function updateCheck(db: Db, id: string, input: CheckEdit): Promise<"ok" | "gone"> {
  const check = await db.equipmentCheck.findFirst({ where: { id } });
  if (!check) return "gone";
  if (check.name === input.name && check.months === input.months && check.every === input.every && check.blocks === input.blocks) return "ok";
  await db.equipmentCheck.update({ where: { id }, data: input });
  if (check.name !== input.name) await db.equipmentRecord.updateMany({ where: { checkId: id }, data: { checkName: input.name } });
  return "ok";
}

/** Gäller inte längre, eller gäller igen. Det som är gjort ligger kvar. */
export async function setCheckActive(db: Db, id: string, active: boolean): Promise<void> {
  await db.equipmentCheck.updateMany({ where: { id, active: !active }, data: { active } });
}

/**
 * Registrerar att det är gjort. Ett underkännande kan få en åtgärd i handlingsplanen, med den som
 * registrerade som ansvarig.
 */
export async function addRecord(db: Db, by: By, checkId: string, input: RecordInput, now = new Date()): Promise<{ id: string } | "gone"> {
  const m = messages[by.lang];
  const check = await db.equipmentCheck.findFirst({ where: { id: checkId, active: true, equipment: { active: true } }, select: { id: true, name: true, months: true, every: true, equipmentName: true } });
  if (!check) return "gone";
  const nextAt = nextFor(input.doneAt, check.months, input.result as Result, input.nextAt, everyOf(check.every));
  const record = await db.equipmentRecord.create({
    data: { checkId: check.id, equipmentName: check.equipmentName, checkName: check.name, doneAt: fromIso(input.doneAt), result: input.result, note: input.note, location: input.location, nextAt: nextAt ? fromIso(nextAt) : null, doneById: by.id, doneByName: by.name },
    select: { id: true },
  });
  if (input.actionTitle) {
    const due = new Date(now);
    due.setHours(12, 0, 0, 0);
    due.setDate(due.getDate() + ACTION_DAYS);
    await db.action.create({ data: { title: input.actionTitle, why: input.note || fmt(m.actionWhy, { check: check.name, name: check.equipmentName }), source: SOURCE, sourceKey: recordSourceKey(record.id), priority: input.result === "failed" ? 1 : 2, responsibleId: by.id, dueDate: due } });
  }
  return record;
}

/**
 * Tar bort ett tillfälle som lagts in fel, och åtgärden som hör till det om den inte är klar. Det står kvar
 * i ändringsloggen.
 */
export async function removeRecord(db: Db, id: string, byName = ""): Promise<string | null> {
  // Filen till tillfället märks som raderad i registret (docs/fillagring.md). Den ligger kvar i lagret.
  const file = await db.equipmentFile.findFirst({ where: { recordId: id }, select: { id: true, pathname: true } });
  if (file) {
    await db.equipmentFile.delete({ where: { id: file.id } });
    await releaseFiles(db, [file.pathname], byName);
  }
  const n = await db.equipmentRecord.deleteMany({ where: { id } });
  if (n.count) await db.action.deleteMany({ where: { source: SOURCE, sourceKey: recordSourceKey(id), doneAt: null } });
  return file?.pathname ?? null;
}
