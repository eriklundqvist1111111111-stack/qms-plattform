/**
 * Nivån Utökad (docs/dokument.md): dra in ett dokument som inte längre används, ta tillbaka det, och hur länge
 * ersatta versioner och indragna dokument sparas. Inget rensas av sig självt: den ansvariga rensar det som
 * har passerat sin tid. Körs inom enheten.
 */
import "server-only";
import type { Db } from "@/core/audit";
import { fromIso, toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { keepUntil, KEEP_YEARS } from "./rules";

/** Drar in dokumentet. Inte medan en ny version väntar: den tas bort eller godkänns först. */
export async function withdrawDoc(db: Db, documentId: string, reason: string, by: { name: string }, now = new Date()): Promise<"ok" | "gone" | "pending" | "already"> {
  const doc = await db.document.findFirst({ where: { id: documentId }, select: { id: true, withdrawnAt: true, versions: { where: { stage: { not: "approved" } }, select: { id: true } } } });
  if (!doc) return "gone";
  if (doc.withdrawnAt) return "already";
  if (doc.versions.length) return "pending";
  await db.document.update({ where: { id: doc.id }, data: { withdrawnAt: fromIso(todayIso(now)), withdrawReason: reason, withdrawnByName: by.name } });
  return "ok";
}

/** Tar tillbaka ett indraget dokument. Orsaken står kvar i ändringsloggen. */
export async function restoreDoc(db: Db, documentId: string): Promise<"ok" | "gone"> {
  const n = await db.document.updateMany({ where: { id: documentId, withdrawnAt: { not: null } }, data: { withdrawnAt: null, withdrawReason: "", withdrawnByName: "" } });
  return n.count === 1 ? "ok" : "gone";
}

/** Så många år sparas ersatta versioner och indragna dokument. 0: tills vidare. */
export async function keepYears(): Promise<number> {
  return (await prisma.documentSettings.findFirst({ select: { keepYears: true } }))?.keepYears ?? 0;
}

export async function setKeepYears(db: Db, years: number): Promise<void> {
  if (!(KEEP_YEARS as readonly number[]).includes(years)) return;
  const row = await db.documentSettings.findFirst({ select: { id: true, keepYears: true } });
  if (!row) await db.documentSettings.create({ data: { keepYears: years } });
  else if (row.keepYears !== years) await db.documentSettings.update({ where: { id: row.id }, data: { keepYears: years } });
}

export type Expired = {
  /** Ersatta versioner vars tid har gått, i dokument som finns kvar. */
  versions: { id: string; code: string; title: string; version: string; until: string }[];
  /** Indragna dokument vars tid har gått. De tas bort med alla sina versioner. */
  documents: { id: string; code: string; title: string; until: string }[];
};

/** Det som får rensas i dag. Tomt när inget sparas en viss tid. */
export async function expired(years: number, today = todayIso()): Promise<Expired> {
  if (years <= 0) return { versions: [], documents: [] };
  const [old, gone] = await Promise.all([
    prisma.documentVersion.findMany({ where: { obsoleteAt: { not: null }, stage: "approved" }, select: { id: true, version: true, obsoleteAt: true, document: { select: { code: true, title: true, withdrawnAt: true } } }, orderBy: { obsoleteAt: "asc" } }),
    prisma.document.findMany({ where: { withdrawnAt: { not: null } }, select: { id: true, code: true, title: true, withdrawnAt: true }, orderBy: { withdrawnAt: "asc" } }),
  ]);
  const past = (day: Date) => keepUntil(toIso(day), years)! <= today;
  return {
    documents: gone.filter((d) => past(d.withdrawnAt!)).map((d) => ({ id: d.id, code: d.code, title: d.title, until: keepUntil(toIso(d.withdrawnAt!), years)! })),
    // Ett indraget dokuments versioner följer dokumentet, inte sin egen dag: annars blir det kvar utan historik.
    versions: old.filter((v) => !v.document.withdrawnAt && past(v.obsoleteAt!)).map((v) => ({ id: v.id, code: v.document.code, title: v.document.title, version: v.version, until: keepUntil(toIso(v.obsoleteAt!), years)! })),
  };
}

/**
 * Rensar det som har passerat sin tid. Svarar med hur mycket som togs bort, och filernas platser i lagringen
 * så att den som anropar kan ta bort dem. Den gällande versionen av ett dokument som används rensas aldrig.
 */
export async function purgeExpired(db: Db, years: number, today = todayIso()): Promise<{ versions: number; documents: number; files: string[] }> {
  const list = await expired(years, today);
  const versionIds = list.versions.map((v) => v.id);
  const documentIds = list.documents.map((d) => d.id);
  if (!versionIds.length && !documentIds.length) return { versions: 0, documents: 0, files: [] };
  const files = await db.documentFile.findMany({ where: { OR: [{ versionId: { in: versionIds } }, { version: { documentId: { in: documentIds } } }] }, select: { pathname: true } });
  const gone = await db.documentVersion.deleteMany({ where: { id: { in: versionIds }, obsoleteAt: { not: null } } });
  await db.documentVersion.deleteMany({ where: { documentId: { in: documentIds } } });
  const docs = await db.document.deleteMany({ where: { id: { in: documentIds }, withdrawnAt: { not: null } } });
  return { versions: gone.count, documents: docs.count, files: files.map((f) => f.pathname) };
}
