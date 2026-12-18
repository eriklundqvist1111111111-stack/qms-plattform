/**
 * Protokoll och intyg som uppladdade filer på ett tillfälle (docs/utrustning.md). Samma regler som för
 * dokumentens filer (docs/dokument.md): filen ligger i fillagringen, aldrig i databasen, platsen måste höra
 * till enheten och tillfället, och innehållet ska stämma med sorten. Högst en fil per tillfälle.
 */
import type { Db } from "@/core/audit";
import { toIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { contentMatches, FILE_MAX_BYTES, fileTypeOf } from "@/core/file-rules";
import { fileChecksum, fileHead, prefixFor, removeFile } from "@/core/files";
import { registerFile, releaseFiles } from "@/core/stored-file-rows";

/** Det filen hör till i lagringen: tillfället. */
export const ownerOf = (recordId: string) => `utrustning/${recordId}`;

/** Ligger platsen under enhetens egen mapp för tillfället? Platsen kommer från webbläsaren. */
export const ownUploadPath = (unitId: string, recordId: string, pathname: string) =>
  pathname.startsWith(prefixFor(unitId, ownerOf(recordId))) && !pathname.includes("..");

/** Tillfället en fil ska höra till, om det finns på enheten och inte redan har en fil. */
export async function recordForUpload(recordId: string): Promise<{ id: string } | "gone" | "has-file"> {
  const r = await prisma.equipmentRecord.findFirst({ where: { id: recordId }, select: { id: true, file: { select: { id: true } } } });
  if (!r) return "gone";
  return r.file ? "has-file" : { id: r.id };
}

export type AttachResult = "ok" | "gone" | "has-file" | "missing" | "bad";

/** Kopplar en uppladdad fil till tillfället. Det webbläsaren säger om storleken och sorten används inte. */
export async function attachFile(db: Db, unitId: string, by: { id: string; name: string }, recordId: string, pathname: string, name: string): Promise<AttachResult> {
  const type = fileTypeOf(name);
  if (!type || !ownUploadPath(unitId, recordId, pathname)) return "bad";
  const r = await db.equipmentRecord.findFirst({ where: { id: recordId }, select: { id: true, equipmentName: true, checkName: true, doneAt: true, file: { select: { id: true } } } });
  if (!r) return "gone";
  if (r.file) return "has-file";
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
  await db.equipmentFile.create({ data: { recordId, label: `${r.equipmentName}: ${r.checkName} ${toIso(r.doneAt)}`, name, type, size: info.size, pathname, uploadedById: by.id, uploadedByName: by.name } });
  await registerFile(db, { key: pathname, kind: "utrustning", name, type, size: info.size, sha256: info.sha256, by });
  return "ok";
}

/** Tar bort en uppladdad fil som inte blev kopplad. En plats som redan hör till en sparad fil rörs inte. */
export async function removeStray(pathname: string): Promise<void> {
  if (await prisma.equipmentFile.count({ where: { pathname } })) return;
  await removeFile(pathname);
}

/** Tar bort filen från ett tillfälle. Filen märks som raderad i registret och ligger kvar i lagret (docs/fillagring.md). */
export async function detachFile(db: Db, fileId: string, byName = ""): Promise<boolean> {
  const file = await db.equipmentFile.findFirst({ where: { id: fileId }, select: { id: true, pathname: true } });
  if (!file) return false;
  await db.equipmentFile.delete({ where: { id: file.id } });
  await releaseFiles(db, [file.pathname], byName);
  return true;
}
