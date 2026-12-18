import { createHash } from "node:crypto";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { eraseCompany, setCompanyStatus } from "../company-store";
import { prisma } from "../db";
import { fileChecksum, fileInfo, newPathname, saveLocalFile } from "../files";
import { unscoped, withUnit } from "../scope";
import { fileStats, keysOfCompany, purgeAfterDays, purgeReleased, registerFile, releaseFiles, verifyFiles } from "../stored-files";
import { setUpCompany } from "../../packs/setup";

// Registret över uppladdade filer mot databasen (docs/fillagring.md): kontrollsumman, mjuk radering,
// filkontrollen och rensningen. Lagret är en mapp på datorn i testerna. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const pdf = (s: string) => new TextEncoder().encode(`%PDF-1.4 ${s}`);
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
let dir = "";

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "qms-register-"));
  delete process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.STORAGE_PROVIDER;
  process.env.FILE_STORE_DIR = dir;
});

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Enheten", name: "Rut", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "general" });
  if (!made.ok) throw new Error(made.error);
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const by = { id: admin.id, name: admin.name };
  /** Lägger en fil i lagret och skriver in den i registret, som en modul gör när en fil kopplas. */
  const add = async (fileName: string, bytes: Uint8Array) => {
    const key = newPathname(made.unitId, "dokument/prov", fileName);
    expect(await saveLocalFile(key, bytes)).toBe(true);
    const sum = (await fileChecksum(key))!;
    await run((db) => registerFile(db, { key, kind: "dokument", name: fileName, type: "application/pdf", size: sum.size, sha256: sum.sha256, by }));
    return key;
  };
  const rows = () => withUnit(made.unitId, () => prisma.storedFile.findMany({ orderBy: { createdAt: "asc" } }));
  return { ...made, name: `${name} ${stamp}`, run, by, add, rows };
}

describe("registret över uppladdade filer", () => {
  it("kontrollsumman räknas på det som ligger i lagret, och filkontrollen hittar en fil som saknas eller har ändrats", async () => {
    const c = await company("Reg1");
    const other = await company("Reg2");
    const one = pdf("ett");
    const [a, b, d] = [await c.add("A.pdf", one), await c.add("B.pdf", pdf("två")), await c.add("D.pdf", pdf("tre"))];
    expect(await fileChecksum(a)).toEqual({ sha256: sha(one), size: one.byteLength });
    expect(await fileChecksum("finns/inte.pdf")).toBeNull();
    expect((await c.rows()).map((r) => [r.name, r.sha256, r.uploadedByName, r.deletedAt])).toEqual([["A.pdf", sha(one), "Rut", null], ["B.pdf", sha(pdf("två")), "Rut", null], ["D.pdf", sha(pdf("tre")), "Rut", null]]);
    // Registret hålls isär mellan enheter.
    expect(await other.rows()).toEqual([]);
    expect(await other.run((db) => releaseFiles(db, [a], "Någon annan"))).toBe(0);

    expect(await verifyFiles({ companyId: c.companyId })).toEqual({ checked: 3, ok: 3, added: 0, missing: [], changed: [] });
    // En fil försvinner ur lagret, och en annan får annat innehåll: kontrollen pekar ut dem med radens id, inte platsen.
    const ids = Object.fromEntries((await c.rows()).map((r) => [r.key, r.id]));
    const { rm } = await import("node:fs/promises");
    await rm(path.join(dir, b));
    await writeFile(path.join(dir, d), pdf("ändrad i smyg"));
    expect(await verifyFiles({ companyId: c.companyId })).toEqual({ checked: 3, ok: 1, added: 0, missing: [ids[b]], changed: [ids[d]] });
    // Det andra företaget berörs inte.
    expect(await verifyFiles({ companyId: other.companyId })).toEqual({ checked: 0, ok: 0, added: 0, missing: [], changed: [] });
    // Städar: företaget tas bort, så att filkontrollen för alla företag är ren för andra tester.
    await setCompanyStatus(actor, c.companyId, { status: "CLOSED", activeUntil: null, note: "" });
    expect(await eraseCompany(c.companyId, c.name)).toBe("ok");
  });

  it("en fil från tiden före registret får sin kontrollsumma första gången den kontrolleras", async () => {
    const c = await company("Reg3");
    const bytes = pdf("gammal");
    const key = newPathname(c.unitId, "dokument/gammal", "Gammal.pdf");
    await saveLocalFile(key, bytes);
    await c.run((db) => db.storedFile.create({ data: { key, kind: "dokument", name: "Gammal.pdf", type: "application/pdf", size: bytes.byteLength, uploadedByName: "Rut" } }));
    expect(await verifyFiles({ companyId: c.companyId })).toEqual({ checked: 1, ok: 0, added: 1, missing: [], changed: [] });
    expect((await c.rows())[0]!.sha256).toBe(sha(bytes));
    expect(await verifyFiles({ companyId: c.companyId })).toEqual({ checked: 1, ok: 1, added: 0, missing: [], changed: [] });
  });

  it("en raderad fil ligger kvar i lagret, och tas bort därifrån först efter den tid som är bestämd", async () => {
    const c = await company("Reg4");
    const now = new Date();
    const [keep, gone] = [await c.add("Kvar.pdf", pdf("kvar")), await c.add("Bort.pdf", pdf("bort"))];
    expect(await c.run((db) => releaseFiles(db, [gone], "Rut", now))).toBe(1);
    // En gång till ändrar inget: vem som raderade och när står kvar.
    expect(await c.run((db) => releaseFiles(db, [gone, "finns/inte"], "Någon annan"))).toBe(0);
    expect((await c.rows()).map((r) => [r.name, r.deletedByName, r.purgedAt])).toEqual([["Kvar.pdf", null, null], ["Bort.pdf", "Rut", null]]);
    expect(await fileInfo(gone)).not.toBeNull();
    // Filkontrollen går bara på det som inte är raderat.
    expect(await verifyFiles({ companyId: c.companyId })).toMatchObject({ checked: 1, ok: 1 });

    // Utan en bestämd tid tar appen aldrig bort något ur lagret.
    const env = (e: Record<string, string>) => e as unknown as NodeJS.ProcessEnv;
    expect([purgeAfterDays(env({})), purgeAfterDays(env({ STORAGE_PURGE_AFTER_DAYS: "0" })), purgeAfterDays(env({ STORAGE_PURGE_AFTER_DAYS: "snart" })), purgeAfterDays(env({ STORAGE_PURGE_AFTER_DAYS: "90" }))]).toEqual([null, null, null, 90]);
    const later = (days: number) => new Date(now.getTime() + days * 86_400_000);
    expect(await withUnit(c.unitId, () => purgeReleased(later(400), null))).toBe(0);
    expect(await withUnit(c.unitId, () => purgeReleased(later(89), 90))).toBe(0);
    expect(await fileInfo(gone)).not.toBeNull();
    // Efter 90 dagar: filen är borta ur lagret, raden står kvar, och filen som inte är raderad rörs inte.
    expect(await withUnit(c.unitId, () => purgeReleased(later(91), 90))).toBe(1);
    expect(await fileInfo(gone)).toBeNull();
    expect(await fileInfo(keep)).not.toBeNull();
    expect((await c.rows()).map((r) => [r.name, r.purgedAt !== null])).toEqual([["Kvar.pdf", false], ["Bort.pdf", true]]);
    expect(await withUnit(c.unitId, () => purgeReleased(later(200), 90))).toBe(0);
    // Ändringsloggen säger vad som hände med filen.
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "StoredFile" }, orderBy: { seq: "asc" }, select: { operation: true } }));
    expect(log.map((l) => l.operation)).toEqual(["INSERT", "INSERT", "UPDATE", "UPDATE"]);
  });

  it("ett avslutat företag som raderas får alla sina filer borttagna ur lagret, också de som var raderade i appen", async () => {
    const c = await company("Reg5");
    const other = await company("Reg6");
    const [one, two] = [await c.add("Ett.pdf", pdf("ett")), await c.add("Två.pdf", pdf("två"))];
    const theirs = await other.add("Deras.pdf", pdf("deras"));
    await c.run((db) => releaseFiles(db, [two], "Rut"));
    expect((await keysOfCompany(c.companyId)).sort()).toEqual([one, two].sort());
    expect(await fileStats()).toMatchObject({ files: expect.any(Number), deleted: expect.any(Number) });
    await setCompanyStatus(actor, c.companyId, { status: "CLOSED", activeUntil: null, note: "" });
    expect(await eraseCompany(c.companyId, c.name)).toBe("ok");
    expect([await fileInfo(one), await fileInfo(two)]).toEqual([null, null]);
    expect(await unscoped(() => prisma.storedFile.count({ where: { key: { in: [one, two] } } }))).toBe(0);
    // Det andra företagets fil ligger kvar.
    expect(await fileInfo(theirs)).not.toBeNull();
    expect(await other.rows()).toHaveLength(1);
  });
});
