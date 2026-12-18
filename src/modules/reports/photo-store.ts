/**
 * Bilderna till ärenden i fillagringen (docs/fillagring.md). En ny bild sparas i lagret och får en rad i
 * registret över filer, med kontrollsumma. Finns ingen fillagring uppsatt sparas bilden i databasen som förut,
 * och bilder från tiden före flytten ligger kvar där tills de har flyttats (`movePhotos`).
 *
 * Bilden hämtas alltid genom appen, som först kontrollerar att den hör till rätt enhet och rätt ärende.
 */
import "server-only";
import { createHash } from "node:crypto";
import { audited, SYSTEM, type Db } from "@/core/audit";
import { prisma } from "@/core/db";
import { newPathname, readFile, saveFile } from "@/core/files";
import { imageExt } from "@/core/export-rows";
import type { ImageType } from "@/core/images";
import { registerFile } from "@/core/stored-file-rows";
import { unscoped, withUnit } from "@/core/scope";
import { storage } from "@/core/storage";

/** Det bilden hör till i lagret: ärendet. */
export const ownerOf = (reportId: string) => `bilder/${reportId}`;

/** Sparar en bild till ett ärende, i samma ändring som ärendet. `byName` är den som rapporterade, om det är känt. */
export async function savePhoto(db: Db, report: { id: string; unitId: string }, photo: { type: ImageType; data: Uint8Array }, byName = ""): Promise<void> {
  // Demoföretagen återställs vid varje bygge: deras bilder ligger i databasen, så att inget blir över i lagret.
  const unit = storage() ? await db.unit.findUnique({ where: { id: report.unitId }, select: { company: { select: { isDemo: true } } } }) : null;
  if (!unit || unit.company.isDemo) {
    await db.reportPhoto.create({ data: { reportId: report.id, type: photo.type, data: Buffer.from(photo.data) } });
    return;
  }
  const name = `bild.${imageExt(photo.type)}`;
  const key = newPathname(report.unitId, ownerOf(report.id), name);
  await saveFile(key, photo.data, photo.type);
  await db.reportPhoto.create({ data: { reportId: report.id, type: photo.type, key, size: photo.data.byteLength } });
  await registerFile(db, { key, kind: "bild", name, type: photo.type, size: photo.data.byteLength, sha256: createHash("sha256").update(photo.data).digest("hex"), by: { id: null, name: byName } });
}

/** Bildens innehåll, var den än ligger. Null om den inte finns. */
export async function photoBytes(photo: { key: string | null; data: Uint8Array | null }): Promise<Uint8Array | null> {
  if (photo.key) return readFile(photo.key);
  return photo.data ? new Uint8Array(photo.data) : null;
}

/** Hur många bilder som fortfarande ligger i databasen hos riktiga företag, och ska flyttas. Till ägarsidan. */
export function photosInDatabase(): Promise<number> {
  return unscoped(() => prisma.reportPhoto.count({ where: { key: null, unit: { company: { isDemo: false } } } }));
}

/** Flyttar bilder hos alla riktiga företag, högst `limit` åt gången. Till ägarsidan. Svarar med hur många som flyttades. */
export async function moveAllPhotos(limit = 300): Promise<number> {
  const units = await unscoped(() => prisma.unit.findMany({ where: { company: { isDemo: false }, reportPhotos: { some: { key: null } } }, select: { id: true } }));
  let moved = 0;
  for (const u of units) {
    if (moved >= limit) break;
    moved += await withUnit(u.id, () => movePhotos(Math.min(50, limit - moved)));
  }
  return moved;
}

/**
 * Flyttar bilder från databasen till fillagringen, högst `limit` åt gången. Körs inom enheten, av morgonens
 * körning. Bilden sparas först i lagret och läses tillbaka därifrån innan den tas ur databasen: går något
 * fel ligger den kvar där den var. Svarar med hur många som flyttades.
 */
export async function movePhotos(limit = 50): Promise<number> {
  if (!storage()) return 0;
  const rows = await prisma.reportPhoto.findMany({ where: { key: null, data: { not: null } }, select: { id: true, unitId: true, reportId: true, type: true }, orderBy: { createdAt: "asc" }, take: limit });
  let moved = 0;
  for (const row of rows) {
    const full = await prisma.reportPhoto.findFirst({ where: { id: row.id, key: null }, select: { data: true } });
    if (!full?.data) continue;
    const bytes = new Uint8Array(full.data);
    const name = `bild.${imageExt(row.type as ImageType)}`;
    const key = newPathname(row.unitId, ownerOf(row.reportId), name);
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    await saveFile(key, bytes, row.type);
    const back = await readFile(key);
    if (!back || createHash("sha256").update(back).digest("hex") !== sha256) throw new Error("En bild gick inte att läsa tillbaka ur fillagringen efter flytten.");
    await audited(SYSTEM, async (db) => {
      await db.reportPhoto.updateMany({ where: { id: row.id, key: null }, data: { key, size: bytes.byteLength, data: null } });
      await registerFile(db, { key, kind: "bild", name, type: row.type, size: bytes.byteLength, sha256, by: { id: null, name: "" } });
    });
    moved++;
  }
  return moved;
}
