/**
 * Filen till en version av ett dokument (docs/dokument.md). Uppladdning är ett val per företag, avstängt från
 * början. Filen ligger i fillagringen (src/core/files.ts), och här står bara var. Körs i en ändring för enheten.
 */
import "server-only";
import type { Db } from "@/core/audit";
import { prisma } from "@/core/db";
import { FILE_MAX_BYTES, fileTypeOf } from "@/core/file-rules";
import { fileInfo, prefixFor, removeFile } from "@/core/files";

/** Det filen hör till, i platsen i lagringen. */
export const ownerOf = (versionId: string) => `dokument/${versionId}`;

/** Versionen en fil ska höra till, om den finns på enheten och inte redan har en fil. */
export async function versionForUpload(versionId: string, draftOnly = false): Promise<{ id: string; label: string } | "gone" | "has-file" | "locked"> {
  const v = await prisma.documentVersion.findFirst({ where: { id: versionId }, select: { id: true, version: true, stage: true, document: { select: { code: true, external: true, withdrawnAt: true } }, file: { select: { id: true } } } });
  if (!v) return "gone";
  // Nivån Utökad: filen hör till utkastet. En version som granskas eller är godkänd ändras inte.
  // Ett externt dokument har inga utkast: där läggs filen på versionen. Ett indraget dokument ändras inte.
  if (v.document.withdrawnAt) return "locked";
  if (draftOnly && v.stage !== "draft" && !v.document.external) return "locked";
  return v.file ? "has-file" : { id: v.id, label: `${v.document.code} v${v.version}` };
}

export type AttachResult = "ok" | "gone" | "has-file" | "missing" | "bad";

/**
 * Kopplar en uppladdad fil till versionen. Platsen måste ligga under enhetens och versionens egen början, och
 * filen måste finnas i lagringen: det webbläsaren säger om storleken används inte.
 */
export async function attachFile(db: Db, unitId: string, by: { id: string; name: string }, versionId: string, pathname: string, name: string): Promise<AttachResult> {
  const type = fileTypeOf(name);
  if (!type || !pathname.startsWith(prefixFor(unitId, ownerOf(versionId))) || pathname.includes("..")) return "bad";
  const v = await db.documentVersion.findFirst({ where: { id: versionId }, select: { id: true, version: true, document: { select: { code: true } }, file: { select: { id: true } } } });
  if (!v) return "gone";
  if (v.file) return "has-file";
  const info = await fileInfo(pathname);
  if (!info) return "missing";
  if (info.size > FILE_MAX_BYTES) return "bad";
  await db.documentFile.create({ data: { versionId, label: `${v.document.code} v${v.version}`, name, type, size: info.size, pathname, uploadedById: by.id, uploadedByName: by.name } });
  return "ok";
}

/** Tar bort filen från en version: raden först, sedan filen i lagringen. */
export async function detachFile(db: Db, fileId: string): Promise<boolean> {
  const file = await db.documentFile.findFirst({ where: { id: fileId }, select: { id: true, pathname: true } });
  if (!file) return false;
  await db.documentFile.delete({ where: { id: file.id } });
  await removeFile(file.pathname);
  return true;
}

/** Filerna till ett dokuments versioner, innan dokumentet tas bort: de ska bort ur lagringen också. */
export async function filesOfDocument(db: Db, documentId: string): Promise<string[]> {
  return (await db.documentFile.findMany({ where: { version: { documentId } }, select: { pathname: true } })).map((f) => f.pathname);
}
