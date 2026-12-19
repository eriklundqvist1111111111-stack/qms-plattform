/**
 * Ärendena i papperskorgen (docs/papperskorg.md). Ett ärende som tas bort ligger kvar i 30 dagar med sina
 * bilder, och åtgärderna det lade i handlingsplanen följer med både bort och tillbaka.
 */
import type { Db } from "@/core/audit";
import { prisma } from "@/core/db";
import type { TrashItem } from "@/modules/hooks";

/** Lägger ärendet i papperskorgen. Svarar med om det fanns. */
export async function trashReport(db: Db, id: string, byName: string, now = new Date()): Promise<boolean> {
  const n = (await db.report.updateMany({ where: { id }, data: { deletedAt: now, deletedByName: byName } })).count;
  // Åtgärderna får samma tidpunkt, så att just de kommer tillbaka med ärendet.
  if (n) await db.action.updateMany({ where: { source: "reports", sourceKey: id }, data: { deletedAt: now, deletedByName: byName } });
  return n > 0;
}

export async function trashedReports(numberText: (n: number) => string): Promise<TrashItem[]> {
  const rows = await prisma.report.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" }, select: { id: true, number: true, text: true, deletedAt: true, deletedByName: true } });
  return rows.map((r) => ({ id: r.id, title: numberText(r.number), detail: r.text.slice(0, 120), deletedAt: r.deletedAt!, deletedByName: r.deletedByName }));
}

export async function restoreReport(db: Db, id: string): Promise<boolean> {
  const row = await db.report.findFirst({ where: { id, deletedAt: { not: null } }, select: { deletedAt: true } });
  if (!row) return false;
  await db.report.updateMany({ where: { id }, data: { deletedAt: null, deletedByName: null } });
  await db.action.updateMany({ where: { source: "reports", sourceKey: id, deletedAt: row.deletedAt }, data: { deletedAt: null, deletedByName: null } });
  return true;
}

export async function purgeReports(db: Db, before: Date): Promise<string[]> {
  const ids = (await db.report.findMany({ where: { deletedAt: { lt: before } }, select: { id: true } })).map((r) => r.id);
  if (!ids.length) return [];
  // Bilderna i fillagringen märks som raderade i registret av den som anropar (docs/fillagring.md).
  const keys = (await db.reportPhoto.findMany({ where: { reportId: { in: ids }, key: { not: null } }, select: { key: true } })).map((p) => p.key!);
  await db.reportPhoto.deleteMany({ where: { reportId: { in: ids } } });
  await db.report.deleteMany({ where: { id: { in: ids } } });
  await db.action.deleteMany({ where: { source: "reports", sourceKey: { in: ids } } });
  return keys;
}
