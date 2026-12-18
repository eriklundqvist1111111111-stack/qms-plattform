/**
 * Åtgärderna i papperskorgen (docs/papperskorg.md): de som har lagts in för hand i handlingsplanen. En moduls
 * åtgärder följer det de hör till (ärendet) och sköts av modulen. Allt här körs inom `withTrash`.
 */
import type { Db } from "./audit";
import { prisma } from "./db";

export type TrashRow = { id: string; title: string; detail: string; deletedAt: Date; deletedByName: string | null };

export async function trashAction(db: Db, id: string, byName: string, now = new Date()): Promise<boolean> {
  return (await db.action.updateMany({ where: { id, source: "manual" }, data: { deletedAt: now, deletedByName: byName } })).count > 0;
}

export async function trashedActions(): Promise<TrashRow[]> {
  const rows = await prisma.action.findMany({ where: { deletedAt: { not: null }, source: "manual" }, orderBy: { deletedAt: "desc" }, select: { id: true, title: true, deletedAt: true, deletedByName: true } });
  return rows.map((a) => ({ id: a.id, title: a.title, detail: "", deletedAt: a.deletedAt!, deletedByName: a.deletedByName }));
}

export async function restoreAction(db: Db, id: string): Promise<boolean> {
  return (await db.action.updateMany({ where: { id, source: "manual", deletedAt: { not: null } }, data: { deletedAt: null, deletedByName: null } })).count > 0;
}

/** Tar bort för gott. Körs efter modulernas rensning, så att det som blev över efter dem också försvinner. */
export async function purgeActions(db: Db, before: Date): Promise<number> {
  return (await db.action.deleteMany({ where: { deletedAt: { lt: before } } })).count;
}
