/**
 * Dokumenten i papperskorgen (docs/papperskorg.md). Ett dokument som tas bort ligger kvar i 30 dagar med alla
 * versioner och filer. Filerna tas bort ur fillagringen först när dokumentet rensas för gott.
 */
import type { Db } from "@/core/audit";
import { prisma } from "@/core/db";
import type { TrashItem } from "@/modules/hooks";

export async function trashDocument(db: Db, id: string, byName: string, now = new Date()): Promise<boolean> {
  return (await db.document.updateMany({ where: { id }, data: { deletedAt: now, deletedByName: byName } })).count > 0;
}

export async function trashedDocuments(): Promise<TrashItem[]> {
  const rows = await prisma.document.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" }, select: { id: true, code: true, title: true, deletedAt: true, deletedByName: true } });
  return rows.map((d) => ({ id: d.id, title: d.code, detail: d.title, deletedAt: d.deletedAt!, deletedByName: d.deletedByName }));
}

export async function restoreDocument(db: Db, id: string): Promise<boolean> {
  return (await db.document.updateMany({ where: { id, deletedAt: { not: null } }, data: { deletedAt: null, deletedByName: null } })).count > 0;
}

/** Tar bort för gott, och svarar med filerna som ska bort ur fillagringen. */
export async function purgeDocuments(db: Db, before: Date): Promise<string[]> {
  const ids = (await db.document.findMany({ where: { deletedAt: { lt: before } }, select: { id: true } })).map((d) => d.id);
  if (!ids.length) return [];
  const files = await db.documentFile.findMany({ where: { version: { documentId: { in: ids } } }, select: { pathname: true } });
  await db.documentVersion.deleteMany({ where: { documentId: { in: ids } } });
  await db.document.deleteMany({ where: { id: { in: ids } } });
  return files.map((f) => f.pathname);
}
