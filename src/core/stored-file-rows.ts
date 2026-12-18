/**
 * Raderna i registret över uppladdade filer (docs/fillagring.md): skriva in en fil och märka den som raderad.
 * Ligger för sig, utan något som bara går att köra i appen, så att modulernas `write.ts` och skripten kan
 * använda det. Resten av registret finns i stored-files.ts.
 */
import type { Db } from "./audit";

export type NewFile = { key: string; kind: string; name: string; type: string; size: number; sha256: string; by: { id: string | null; name: string } };

/** Skriver in en fil i registret. Körs i samma ändring som raden filen hör till. */
export async function registerFile(db: Db, f: NewFile): Promise<void> {
  await db.storedFile.create({ data: { key: f.key, kind: f.kind, name: f.name, type: f.type, size: f.size, sha256: f.sha256, uploadedById: f.by.id, uploadedByName: f.by.name } });
}

/** Märker filer som raderade. De ligger kvar i lagret. Svarar med hur många som märktes. */
export async function releaseFiles(db: Db, keys: string[], byName: string, now = new Date()): Promise<number> {
  if (keys.length === 0) return 0;
  return (await db.storedFile.updateMany({ where: { key: { in: keys }, deletedAt: null }, data: { deletedAt: now, deletedByName: byName } })).count;
}
