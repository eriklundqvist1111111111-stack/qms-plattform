import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { fromIso } from "../dates";
import { prisma } from "../db";
import { fileInfo, newPathname, saveLocalFile } from "../files";
import { unscoped, withUnit } from "../scope";
import { purgeAt, TRASH_DAYS, withTrash } from "../trash";
import { purgeActions, restoreAction, trashAction, trashedActions } from "../trash-store";
import { attachFile, ownerOf } from "../../modules/documents/files";
import { purgeDocuments, restoreDocument, trashDocument, trashedDocuments } from "../../modules/documents/trash";
import { createReport } from "../../modules/reports/report-write";
import { purgeReports, restoreReport, trashReport, trashedReports } from "../../modules/reports/trash";
import { setUpCompany } from "../../packs/setup";

// Papperskorgen mot databasen (docs/papperskorg.md): det som tas bort syns inte någonstans, går att återställa
// i 30 dagar och rensas sedan för gott, med bilder och filer. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const day = 86_400_000;

beforeAll(async () => {
  delete process.env.BLOB_READ_WRITE_TOKEN;
  process.env.FILE_STORE_DIR = await mkdtemp(path.join(tmpdir(), "qms-papperskorg-"));
});

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Enheten", name: "Rut", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "general" });
  if (!made.ok) throw new Error(made.error);
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const bin = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => withTrash(() => audited(actor, fn)));
  const see = <T>(fn: () => Promise<T>) => withUnit(made.unitId, fn);
  return { ...made, run, bin, see };
}

describe("papperskorgen", () => {
  it("ett ärende försvinner med bilder och åtgärder, kommer tillbaka helt, och rensas efter 30 dagar", async () => {
    const c = await company("Korg1");
    const other = await company("Korg2");
    const now = new Date();
    const made = await c.run((db) => createReport(db, { text: "Olja på golvet", reporterName: "", source: "app", place: null, photos: [{ type: "image/png", data: new Uint8Array([137, 80, 78, 71]) }], clientId: `klient-${stamp}` }));
    await c.run(async (db) => {
      await db.action.create({ data: { title: "Torka upp", source: "reports", sourceKey: made.id } });
      await db.action.create({ data: { title: "Redan borttagen åtgärd", source: "reports", sourceKey: made.id, deletedAt: new Date(now.getTime() - 5 * day) } });
    });
    const counts = () => c.see(async () => [await prisma.report.count(), await prisma.reportPhoto.count(), await prisma.action.count({ where: { source: "reports" } })]);
    expect(await counts()).toEqual([1, 1, 1]);

    // Ett annat företag kan inte lägga ärendet i papperskorgen.
    expect(await other.run((db) => trashReport(db, made.id, "Någon annan", now))).toBe(false);
    expect(await c.run((db) => trashReport(db, made.id, "Rut", now))).toBe(true);
    // Borta överallt: listor, räkning, bilden och åtgärden. Också utan enhet (länken till den som åtgärdar).
    expect(await counts()).toEqual([0, 0, 0]);
    expect(await c.see(() => prisma.report.findFirst({ where: { id: made.id } }))).toBeNull();
    expect(await unscoped(() => prisma.report.findFirst({ where: { id: made.id } }))).toBeNull();
    expect(await c.run((db) => db.report.updateMany({ where: { id: made.id }, data: { text: "Ändrad" } }))).toEqual({ count: 0 });
    // Skickar mobilen samma rapport en gång till blir det inget nytt ärende.
    expect((await c.run((db) => createReport(db, { text: "Olja på golvet", reporterName: "", source: "app", place: null, photos: [], clientId: `klient-${stamp}` }))).id).toBe(made.id);

    // Papperskorgen visar det, men bara för det egna företaget.
    const listed = await c.see(() => withTrash(() => trashedReports((n) => `Ärende ${n}`)));
    expect(listed).toMatchObject([{ id: made.id, title: `Ärende ${made.number}`, detail: "Olja på golvet", deletedByName: "Rut" }]);
    expect(await other.see(() => withTrash(() => trashedReports((n) => `Ärende ${n}`)))).toEqual([]);
    expect(await other.bin((db) => restoreReport(db, made.id))).toBe(false);
    // För tidigt att rensa: inget händer.
    await c.bin((db) => purgeReports(db, new Date(now.getTime() - TRASH_DAYS * day)));
    expect((await c.see(() => withTrash(() => trashedReports(String)))).length).toBe(1);

    // Tillbaka: ärendet, bilden och just den åtgärd som följde med (inte den som var borttagen sedan förut).
    expect(await c.bin((db) => restoreReport(db, made.id))).toBe(true);
    expect(await counts()).toEqual([1, 1, 1]);
    expect(await c.see(() => prisma.report.findFirstOrThrow({ where: { id: made.id }, select: { text: true, deletedAt: true, deletedByName: true } }))).toEqual({ text: "Olja på golvet", deletedAt: null, deletedByName: null });
    expect(await c.bin((db) => restoreReport(db, made.id))).toBe(false);

    // Borttaget igen, och 30 dagar senare rensas det för gott.
    expect(await c.run((db) => trashReport(db, made.id, "Rut", now))).toBe(true);
    expect(purgeAt(now).getTime() - now.getTime()).toBe(TRASH_DAYS * day);
    await c.bin((db) => purgeReports(db, new Date(now.getTime() + 1000)));
    await c.bin((db) => purgeActions(db, new Date(now.getTime() + 1000)));
    expect(await c.see(() => withTrash(async () => [await prisma.report.count(), await prisma.reportPhoto.count(), await prisma.action.count({ where: { source: "reports" } })]))).toEqual([0, 0, 0]);
    // Ändringsloggen har kvar hela historien.
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "Report" }, orderBy: { seq: "asc" }, select: { operation: true } }));
    expect(log.map((l) => l.operation)).toEqual(["INSERT", "UPDATE", "UPDATE", "UPDATE", "DELETE"]);
  });

  it("ett dokument försvinner med versioner och filer, ID-numret är upptaget så länge, och filen tas bort först vid rensningen", async () => {
    const c = await company("Korg3");
    const now = new Date();
    const admin = await c.see(() => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
    const { doc, version } = await c.run(async (db) => {
      const area = await db.documentArea.findFirstOrThrow();
      const type = await db.documentType.findFirstOrThrow();
      const doc = await db.document.create({ data: { code: "KORG-1", title: "Rutin i korgen", areaId: area.id, typeId: type.id } });
      const version = await db.documentVersion.create({ data: { documentId: doc.id, version: "1", validMonths: 12, signedAt: fromIso("2026-06-01"), reviewAt: fromIso("2027-06-01") } });
      return { doc, version, area, type };
    });
    const pathname = newPathname(c.unitId, ownerOf(version.id), "Rutin.pdf");
    expect(await saveLocalFile(pathname, new TextEncoder().encode("%PDF-1.4 fil"))).toBe(true);
    expect(await c.run((db) => attachFile(db, c.unitId, { id: admin.id, name: admin.name }, version.id, pathname, "Rutin.pdf"))).toBe("ok");
    const counts = () => c.see(async () => [await prisma.document.count({ where: { code: "KORG-1" } }), await prisma.documentVersion.count({ where: { documentId: doc.id } }), await prisma.documentFile.count()]);
    expect(await counts()).toEqual([1, 1, 1]);

    expect(await c.run((db) => trashDocument(db, doc.id, "Rut", now))).toBe(true);
    expect(await counts()).toEqual([0, 0, 0]);
    expect(await c.see(() => prisma.documentFile.findFirst({ where: { versionId: version.id } }))).toBeNull();
    // Filen ligger kvar i lagringen så länge dokumentet går att återställa.
    expect(await fileInfo(pathname)).not.toBeNull();
    // ID-numret är upptaget: ett nytt dokument med samma nummer stoppas av databasen.
    await expect(c.run((db) => db.document.create({ data: { code: "KORG-1", title: "Ett nytt", areaId: doc.areaId, typeId: doc.typeId } }))).rejects.toThrow();
    expect(await c.see(() => withTrash(trashedDocuments))).toMatchObject([{ id: doc.id, title: "KORG-1", detail: "Rutin i korgen", deletedByName: "Rut" }]);

    expect(await c.bin((db) => restoreDocument(db, doc.id))).toBe(true);
    expect(await counts()).toEqual([1, 1, 1]);

    expect(await c.run((db) => trashDocument(db, doc.id, "Rut", now))).toBe(true);
    expect(await c.bin((db) => purgeDocuments(db, now))).toEqual([]);
    const gone = await c.bin((db) => purgeDocuments(db, new Date(now.getTime() + 1000)));
    expect(gone).toEqual([pathname]);
    expect(await c.see(() => withTrash(() => prisma.document.count({ where: { code: "KORG-1" } })))).toBe(0);
  });

  it("en åtgärd som lagts in för hand går att ta bort och återställa, men inte en moduls åtgärd", async () => {
    const c = await company("Korg4");
    const now = new Date();
    const [manual, fromModule] = await c.run(async (db) => [await db.action.create({ data: { title: "Köp nya skyltar", source: "manual" } }), await db.action.create({ data: { title: "Från en modul", source: "checks", sourceKey: "x" } })]);
    expect(await c.run((db) => trashAction(db, fromModule.id, "Rut", now))).toBe(false);
    expect(await c.run((db) => trashAction(db, manual.id, "Rut", now))).toBe(true);
    expect(await c.see(() => prisma.action.count({ where: { id: manual.id } }))).toBe(0);
    expect(await c.see(() => withTrash(trashedActions))).toMatchObject([{ id: manual.id, title: "Köp nya skyltar", deletedByName: "Rut" }]);
    expect(await c.bin((db) => restoreAction(db, manual.id))).toBe(true);
    expect(await c.see(() => prisma.action.count({ where: { id: manual.id } }))).toBe(1);
    expect(await c.run((db) => trashAction(db, manual.id, "Rut", now))).toBe(true);
    expect(await c.bin((db) => purgeActions(db, now))).toBe(0);
    expect(await c.bin((db) => purgeActions(db, new Date(now.getTime() + 1000)))).toBe(1);
    // Städar: inget ska ligga kvar som stör andra tester.
    await c.run((db) => db.action.deleteMany({ where: { id: fromModule.id } }));
  });
});
