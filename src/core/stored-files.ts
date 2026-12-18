/**
 * Registret över uppladdade filer (docs/fillagring.md): en rad per fil i fillagringen, med kontrollsumman.
 *
 * - En fil som sparas får en rad här (`registerFile`), med kontrollsumman räknad på det som ligger i lagret.
 * - En fil som raderas i appen tas inte bort ur lagret: raden märks med `deletedAt` (`releaseFiles`), och filen
 *   visas inte längre. Den tas bort ur lagret först av rensningen (`purgeReleased`), om en tid är bestämd,
 *   eller när ett avslutat företag raderas.
 * - `verifyFiles` läser varje fil och jämför med kontrollsumman: det är provet att filerna går att läsa tillbaka.
 */
import "server-only";
import { audited, SYSTEM } from "./audit";
import { prisma } from "./db";
import { fileChecksum, removeFile } from "./files";
import { unscoped, withUnit } from "./scope";

export { registerFile, releaseFiles, type NewFile } from "./stored-file-rows";

/** Hur länge en raderad fil ligger kvar i lagret, i dagar (`STORAGE_PURGE_AFTER_DAYS`). Null: den tas aldrig bort härifrån. */
export function purgeAfterDays(env: NodeJS.ProcessEnv = process.env): number | null {
  const n = Number(env.STORAGE_PURGE_AFTER_DAYS);
  return Number.isInteger(n) && n >= 1 && n <= 3650 ? n : null;
}

/**
 * Tar bort raderade filer ur lagret när de har legat kvar så länge som är bestämt. Utan en bestämd tid händer
 * inget: då sköts det av lagrets egna regler (docs/fillagring.md). Raden står kvar, märkt med `purgedAt`.
 * Körs inom enheten.
 */
export async function purgeReleased(now = new Date(), days = purgeAfterDays()): Promise<number> {
  if (!days) return 0;
  const before = new Date(now.getTime() - days * 86_400_000);
  const rows = await prisma.storedFile.findMany({ where: { deletedAt: { lt: before }, purgedAt: null }, select: { id: true, key: true }, take: 500 });
  if (rows.length === 0) return 0;
  for (const r of rows) await removeFile(r.key);
  await audited(SYSTEM, (db) => db.storedFile.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { purgedAt: now } }));
  return rows.length;
}

/** Platserna för ett företags alla filer som ligger kvar i lagret, också de raderade. Till när företaget raderas. */
export async function keysOfCompany(companyId: string): Promise<string[]> {
  return (await unscoped(() => prisma.storedFile.findMany({ where: { unit: { companyId }, purgedAt: null }, select: { key: true } }))).map((f) => f.key);
}

export type VerifyResult = {
  /** Filer som lästes och jämfördes. */
  checked: number;
  ok: number;
  /** Filer från tiden före registret som fick sin kontrollsumma nu. */
  added: number;
  /** Filer som saknas i lagret, och filer vars innehåll inte stämmer med kontrollsumman. Radens id, aldrig platsen. */
  missing: string[];
  changed: string[];
};

/**
 * Läser varje fil som inte är raderad och jämför med kontrollsumman i registret. Går igenom alla företag, eller
 * ett (`companyId`). Ändrar inget i lagret. En fil utan kontrollsumma får den nu. `limit` är för att kunna
 * dela upp ett stort lager på flera körningar.
 */
export async function verifyFiles(opts: { companyId?: string; limit?: number } = {}): Promise<VerifyResult> {
  const out: VerifyResult = { checked: 0, ok: 0, added: 0, missing: [], changed: [] };
  const rows = await unscoped(() =>
    prisma.storedFile.findMany({ where: { deletedAt: null, purgedAt: null, ...(opts.companyId ? { unit: { companyId: opts.companyId } } : {}) }, select: { id: true, unitId: true, key: true, sha256: true, size: true }, orderBy: { createdAt: "asc" }, take: opts.limit ?? 5000 }),
  );
  for (const r of rows) {
    out.checked++;
    const sum = await fileChecksum(r.key);
    if (!sum) out.missing.push(r.id);
    else if (r.sha256 === null) {
      // Storleken ska ändå stämma med det som sparades när filen laddades upp.
      if (sum.size !== r.size) out.changed.push(r.id);
      else {
        await withUnit(r.unitId, () => audited(SYSTEM, (db) => db.storedFile.updateMany({ where: { id: r.id, sha256: null }, data: { sha256: sum.sha256 } })));
        out.added++;
      }
    } else if (sum.sha256 !== r.sha256 || sum.size !== r.size) out.changed.push(r.id);
    else out.ok++;
  }
  return out;
}

/** Hur många filer registret har, och hur många som är raderade i appen men ligger kvar i lagret. Till ägarsidan. */
export async function fileStats(): Promise<{ files: number; deleted: number }> {
  const [files, deleted] = await unscoped(() => Promise.all([prisma.storedFile.count({ where: { deletedAt: null } }), prisma.storedFile.count({ where: { deletedAt: { not: null }, purgedAt: null } })]));
  return { files, deleted };
}
