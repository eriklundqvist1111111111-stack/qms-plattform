/**
 * Filen till en version av ett dokument (docs/dokument.md). Uppladdning är ett val per företag, avstängt från
 * början. Filen ligger i fillagringen (src/core/files.ts), och här står bara var. Körs i en ändring för enheten.
 */
import "server-only";
import type { Db } from "@/core/audit";
import { prisma } from "@/core/db";
import { contentMatches, FILE_MAX_BYTES, fileTypeOf } from "@/core/file-rules";
import { fileChecksum, fileHead, prefixFor, removeFile } from "@/core/files";
import { registerFile, releaseFiles } from "@/core/stored-file-rows";

/** Det filen hör till, i platsen i lagringen. */
export const ownerOf = (versionId: string) => `dokument/${versionId}`;

/** Ligger platsen under enhetens egen mapp för versionen? Platsen kommer från webbläsaren. */
export const ownUploadPath = (unitId: string, versionId: string, pathname: string) =>
  pathname.startsWith(prefixFor(unitId, ownerOf(versionId))) && !pathname.includes("..");

/**
 * Tar bort en uppladdad fil som inte blev kopplad. En plats som redan hör till en sparad fil rörs inte: annars
 * kunde den som känner platsen ta bort en godkänd fil genom att skicka den en gång till.
 */
export async function removeStray(pathname: string): Promise<void> {
  if (await prisma.documentFile.count({ where: { pathname } })) return;
  await removeFile(pathname);
}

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
  if (!type || !ownUploadPath(unitId, versionId, pathname)) return "bad";
  const v = await db.documentVersion.findFirst({ where: { id: versionId }, select: { id: true, version: true, document: { select: { code: true } }, file: { select: { id: true } } } });
  if (!v) return "gone";
  if (v.file) return "has-file";
  // Storleken och kontrollsumman räknas på det som ligger i lagret, inte på det webbläsaren säger.
  const info = await fileChecksum(pathname);
  if (!info) return "missing";
  if (info.size > FILE_MAX_BYTES) return "bad";
  // Innehållet ska stämma med sorten: en fil som bara heter .pdf tas inte emot, och tas bort ur lagringen.
  const head = await fileHead(pathname);
  if (!head || !contentMatches(type, head)) {
    await removeFile(pathname);
    return "bad";
  }
  await db.documentFile.create({ data: { versionId, label: `${v.document.code} v${v.version}`, name, type, size: info.size, pathname, uploadedById: by.id, uploadedByName: by.name } });
  await registerFile(db, { key: pathname, kind: "dokument", name, type, size: info.size, sha256: info.sha256, by });
  return "ok";
}

/**
 * Tar bort filen från en version. Filen tas inte bort ur lagret: den märks som raderad i registret och visas
 * inte längre (docs/fillagring.md).
 */
export async function detachFile(db: Db, fileId: string, byName = ""): Promise<boolean> {
  const file = await db.documentFile.findFirst({ where: { id: fileId }, select: { id: true, pathname: true } });
  if (!file) return false;
  await db.documentFile.delete({ where: { id: file.id } });
  await releaseFiles(db, [file.pathname], byName);
  return true;
}

/** Filerna till ett dokuments versioner, innan dokumentet tas bort: de ska bort ur lagringen också. */
export async function filesOfDocument(db: Db, documentId: string): Promise<string[]> {
  return (await db.documentFile.findMany({ where: { version: { documentId } }, select: { pathname: true } })).map((f) => f.pathname);
}
