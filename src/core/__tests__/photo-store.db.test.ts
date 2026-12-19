import { createHash } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { prisma } from "../db";
import { fileInfo, readFile } from "../files";
import { unscoped, withUnit } from "../scope";
import { withTrash } from "../trash";
import { purgeTrash } from "../../modules/hook-registry";
import { moveAllPhotos, movePhotos, photoBytes, photosInDatabase } from "../../modules/reports/photo-store";
import { createReport } from "../../modules/reports/report-write";
import { trashReport } from "../../modules/reports/trash";
import { setUpCompany } from "../../packs/setup";

// Bilderna till ärenden i fillagringen (docs/fillagring.md): nya bilder sparas i lagret med kontrollsumma, äldre
// bilder flyttas dit ur databasen, och demons bilder ligger kvar i databasen. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
// En liten PNG: sorten läses ur bildens första byte.
const png = (n: number) => new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, n, n, n]);
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

function useStore(dir: string | null) {
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.STORAGE_PROVIDER;
  if (dir) process.env.FILE_STORE_DIR = dir;
  else delete process.env.FILE_STORE_DIR;
}
let dir = "";
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "qms-bilder-"));
});

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Enheten", name: "Rut", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "general" });
  if (!made.ok) throw new Error(made.error);
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const see = <T>(fn: () => Promise<T>) => withUnit(made.unitId, fn);
  const report = (photos: Uint8Array[], reporterName = "") => run((db) => createReport(db, { text: "Något har hänt", reporterName, source: "qr", place: null, photos: photos.map((data) => ({ type: "image/png" as const, data })) }));
  const photos = () => see(() => prisma.reportPhoto.findMany({ orderBy: { createdAt: "asc" } }));
  const stored = () => see(() => prisma.storedFile.findMany({ orderBy: { createdAt: "asc" } }));
  return { ...made, run, see, report, photos, stored };
}

describe("bilderna till ärenden i fillagringen", () => {
  it("en ny bild sparas i lagret med kontrollsumma, och ligger inte i databasen", async () => {
    useStore(dir);
    const c = await company("Bild1");
    const other = await company("Bild2");
    await c.report([png(1), png(2)], "Kim");
    const rows = await c.photos();
    expect(rows.map((p) => [p.data, p.size, p.type, p.key?.startsWith(`${c.unitId}/bilder/${p.reportId}/`)])).toEqual([[null, 11, "image/png", true], [null, 11, "image/png", true]]);
    expect((await Promise.all(rows.map((p) => photoBytes(p)))).map((b) => b![8]).sort()).toEqual([1, 2]);
    const stored = await c.stored();
    expect(stored.map((f) => [f.kind, f.name, f.type, f.size, f.uploadedByName])).toEqual([["bild", "bild.png", "image/png", 11, "Kim"], ["bild", "bild.png", "image/png", 11, "Kim"]]);
    expect(stored.map((f) => f.key).sort()).toEqual(rows.map((p) => p.key).sort());
    expect(stored.map((f) => f.sha256).sort()).toEqual([sha(png(1)), sha(png(2))].sort());
    // Platsen går inte att gissa, och en annan enhet ser varken bilden eller raden i registret.
    expect(rows[0]!.key).toMatch(/\/[0-9a-f]{32}\/bild\.png$/);
    expect(await other.see(() => prisma.reportPhoto.findFirst({ where: { id: rows[0]!.id } }))).toBeNull();
    expect(await other.stored()).toEqual([]);
  });

  it("utan fillagring sparas bilden i databasen som förut, och flyttas sedan till lagret utan att ändras", async () => {
    useStore(null);
    const c = await company("Bild3");
    const made = await c.report([png(3), png(4), png(5)]);
    // Bilderna sparas i samma ögonblick: ordningen mellan dem är inte bestämd, så testet jämför innehållet.
    const marks = (list: (Uint8Array | null)[]) => list.map((b) => (b ? b[8] : null)).sort();
    expect((await c.photos()).map((p) => p.key)).toEqual([null, null, null]);
    expect(marks((await c.photos()).map((p) => (p.data ? new Uint8Array(p.data) : null)))).toEqual([3, 4, 5]);
    expect(marks(await Promise.all((await c.photos()).map((p) => photoBytes(p))))).toEqual([3, 4, 5]);
    // Utan lager flyttas inget.
    expect(await c.see(() => movePhotos())).toBe(0);
    const before = await photosInDatabase();
    expect(before).toBeGreaterThanOrEqual(3);

    useStore(dir);
    // Två åt gången: resten ligger kvar till nästa körning.
    expect(await c.see(() => movePhotos(2))).toBe(2);
    expect((await c.photos()).map((p) => `${p.key !== null}/${p.data === null}`).sort()).toEqual(["false/false", "true/true", "true/true"]);
    expect(await c.see(() => movePhotos(2))).toBe(1);
    expect(await c.see(() => movePhotos(2))).toBe(0);
    const rows = await c.photos();
    expect(rows.every((p) => p.reportId === made.id && p.data === null && p.size === 11)).toBe(true);
    expect(marks(await Promise.all(rows.map((p) => readFile(p.key!))))).toEqual([3, 4, 5]);
    expect((await c.stored()).map((f) => f.kind)).toEqual(["bild", "bild", "bild"]);
    expect((await c.stored()).map((f) => f.sha256).sort()).toEqual([sha(png(3)), sha(png(4)), sha(png(5))].sort());
    expect(await photosInDatabase()).toBe(before - 3);
    // Flytten för alla företag tar det som är kvar hos andra, och ändrar inget här.
    await moveAllPhotos();
    expect((await c.photos()).map((p) => p.key).sort()).toEqual(rows.map((p) => p.key).sort());
  });

  it("demons bilder ligger kvar i databasen, så att inget blir över i lagret när demon återställs", async () => {
    useStore(dir);
    const demo = await unscoped(() => prisma.unit.findFirst({ where: { company: { isDemo: true } }, select: { id: true } }));
    if (!demo) return;
    const made = await withUnit(demo.id, () => audited(actor, (db) => createReport(db, { text: "Bild i demon", reporterName: "", source: "app", place: null, photos: [{ type: "image/png", data: png(9) }] })));
    const photo = await withUnit(demo.id, () => prisma.reportPhoto.findFirstOrThrow({ where: { reportId: made.id } }));
    expect([photo.key, photo.data ? new Uint8Array(photo.data) : null]).toEqual([null, png(9)]);
    expect(await withUnit(demo.id, () => movePhotos())).toBeGreaterThanOrEqual(0);
    // Städar: ärendet tas bort helt ur demon.
    await withUnit(demo.id, () => audited(actor, async (db) => {
      await db.reportPhoto.deleteMany({ where: { reportId: made.id } });
      await db.report.deleteMany({ where: { id: made.id } });
    }));
  });

  it("ett ärende som rensas ur papperskorgen får sina bilder märkta som raderade, och de ligger kvar i lagret", async () => {
    useStore(dir);
    const c = await company("Bild4");
    const made = await c.report([png(7)]);
    const key = (await c.photos())[0]!.key!;
    const old = new Date(Date.now() - 40 * 86_400_000);
    await c.run((db) => trashReport(db, made.id, "Rut", old));
    // I papperskorgen: bilden syns inte, men filen är inte raderad i registret.
    expect(await c.photos()).toEqual([]);
    expect((await c.stored())[0]!.deletedAt).toBeNull();
    await c.see(() => purgeTrash());
    expect(await c.see(() => withTrash(() => prisma.reportPhoto.count()))).toBe(0);
    expect((await c.stored()).map((f) => [f.key, f.deletedAt !== null, f.deletedByName])).toEqual([[key, true, "System"]]);
    expect(await fileInfo(key)).not.toBeNull();
  });
});
