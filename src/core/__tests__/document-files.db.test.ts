import { createHash } from "node:crypto";
import { mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { fromIso } from "../dates";
import { prisma } from "../db";
import { fileInfo, fileStore, newPathname, openFile, prefixFor, saveLocalFile } from "../files";
import { MESSAGES } from "../i18n";
import { unscoped, withUnit } from "../scope";
import { auditWords } from "../../modules/audit-words";
import { attachFile, detachFile, filesOfDocument, ownerOf, ownUploadPath, removeStray, versionForUpload } from "../../modules/documents/files";
import { setUpCompany } from "../../packs/setup";

// Dokumentens filer mot databasen (docs/dokument.md): filen kopplas till en version, hålls isär mellan enheter,
// och tas bort ur lagringen när den tas bort. Lagringen är en mapp på datorn i testerna. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const bytes = new TextEncoder().encode("%PDF-1.4 påhittad fil");
let dir = "";

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "qms-filer-"));
  delete process.env.BLOB_READ_WRITE_TOKEN;
  process.env.FILE_STORE_DIR = dir;
});

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Enheten", name: "Rut", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "general" });
  if (!made.ok) throw new Error(made.error);
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const version = await run(async (db) => {
    const area = await db.documentArea.findFirstOrThrow();
    const type = await db.documentType.findFirstOrThrow();
    const doc = await db.document.create({ data: { code: "RUT-1", title: "Rutin", areaId: area.id, typeId: type.id } });
    return db.documentVersion.create({ data: { documentId: doc.id, version: "2", validMonths: 12, signedAt: fromIso("2026-06-01"), reviewAt: fromIso("2027-06-01") } });
  });
  return { ...made, run, by: { id: admin.id, name: admin.name }, version };
}

describe("filen till en version av ett dokument", () => {
  it("lagringen är en mapp i testerna, och en plats utanför den stoppas", async () => {
    expect(fileStore()).toBe("local");
    expect(await saveLocalFile("enhet/dokument/v1/abc/skript.exe", bytes)).toBe(false);
    await expect(saveLocalFile("../utanfor/fil.pdf", bytes)).rejects.toThrow();
    expect(await fileInfo("finns/inte.pdf")).toBeNull();
    expect(await openFile("finns/inte.pdf")).toBeNull();
  });

  it("kopplas till versionen när den finns i lagringen, på en plats som hör till enheten och versionen", async () => {
    const c = await company("Fil1");
    const other = await company("Fil2");
    expect(await withUnit(c.unitId, () => versionForUpload(c.version.id))).toEqual({ id: c.version.id, label: "RUT-1 v2" });
    expect(await withUnit(other.unitId, () => versionForUpload(c.version.id))).toBe("gone");

    const pathname = newPathname(c.unitId, ownerOf(c.version.id), "Rutin.pdf");
    expect(pathname.startsWith(prefixFor(c.unitId, ownerOf(c.version.id)))).toBe(true);
    const attach = (p: string, name = "Rutin.pdf", who = c) => who.run((db) => attachFile(db, who.unitId, who.by, c.version.id, p, name));
    // Filen finns inte i lagringen än.
    expect(await attach(pathname)).toBe("missing");
    expect(await saveLocalFile(pathname, bytes)).toBe(true);
    // En plats som hör till en annan enhet eller version, och en sorts fil som inte tas emot, stoppas.
    expect(await attach(newPathname(other.unitId, ownerOf(c.version.id), "Rutin.pdf"))).toBe("bad");
    expect(await attach(newPathname(c.unitId, ownerOf("en-annan-version"), "Rutin.pdf"))).toBe("bad");
    expect(await attach(pathname, "Rutin.exe")).toBe("bad");
    // Den andra enheten kan inte koppla filen till den här enhetens version.
    expect(await other.run((db) => attachFile(db, other.unitId, other.by, c.version.id, newPathname(other.unitId, ownerOf(c.version.id), "Rutin.pdf"), "Rutin.pdf"))).toBe("gone");

    // Namnet räcker inte: en webbsida som heter .pdf tas inte emot, och tas bort ur lagringen.
    const fake = newPathname(c.unitId, ownerOf(c.version.id), "Falsk.pdf");
    expect(await saveLocalFile(fake, new TextEncoder().encode("<html><script>alert(1)</script></html>"))).toBe(true);
    expect(await attach(fake, "Falsk.pdf")).toBe("bad");
    expect(await fileInfo(fake)).toBeNull();
    expect(await withUnit(c.unitId, () => prisma.documentFile.count())).toBe(0);

    expect(await attach(pathname)).toBe("ok");
    const file = await withUnit(c.unitId, () => prisma.documentFile.findFirstOrThrow());
    expect(file).toMatchObject({ versionId: c.version.id, label: "RUT-1 v2", name: "Rutin.pdf", type: "application/pdf", size: bytes.byteLength, uploadedByName: "Rut" });
    // En version har en fil: en till går inte.
    expect(await attach(pathname)).toBe("has-file");
    expect(await withUnit(c.unitId, () => versionForUpload(c.version.id))).toBe("has-file");
    // Platsen kommer från webbläsaren: bara enhetens egen mapp för versionen godtas, och en sparad fil tas
    // aldrig bort som om den vore en fil som blev över. En fil som blev över tas bort.
    expect(ownUploadPath(c.unitId, c.version.id, pathname)).toBe(true);
    expect(ownUploadPath(other.unitId, c.version.id, pathname)).toBe(false);
    expect(ownUploadPath(c.unitId, "en-annan-version", pathname)).toBe(false);
    expect(ownUploadPath(c.unitId, c.version.id, `${pathname}/../../x`)).toBe(false);
    await withUnit(c.unitId, () => removeStray(pathname));
    expect(await fileInfo(pathname)).not.toBeNull();
    const extra = newPathname(c.unitId, ownerOf(c.version.id), "Extra.pdf");
    expect(await saveLocalFile(extra, bytes)).toBe(true);
    await withUnit(c.unitId, () => removeStray(extra));
    expect(await fileInfo(extra)).toBeNull();
    // Filen går att läsa, och den andra enheten ser den inte.
    const stream = await openFile(file.pathname);
    expect(new TextDecoder().decode(await new Response(stream).arrayBuffer())).toBe("%PDF-1.4 påhittad fil");
    expect(await withUnit(other.unitId, () => prisma.documentFile.count())).toBe(0);
    expect(await withUnit(c.unitId, () => audited(actor, (db) => filesOfDocument(db, c.version.documentId)))).toEqual([file.pathname]);

    // Ändringsloggen säger vad som laddades upp, men aldrig var filen ligger.
    const words = auditWords(MESSAGES.sv, "sv", "general");
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "DocumentFile" }, orderBy: { seq: "asc" } }));
    const texts = log.map((e) => describeEntry(e, words));
    expect(texts.map((t) => t.title)).toEqual(["Laddade upp filen Rutin.pdf till RUT-1 v2"]);
    expect(JSON.stringify(texts)).not.toContain(file.pathname.split("/")[3]);

    // Registret har filen, med kontrollsumman räknad på det som ligger i lagret.
    const sha = createHash("sha256").update(bytes).digest("hex");
    expect(await withUnit(c.unitId, () => prisma.storedFile.findMany({ select: { key: true, kind: true, name: true, size: true, sha256: true, deletedAt: true } }))).toEqual([{ key: file.pathname, kind: "dokument", name: "Rutin.pdf", size: bytes.byteLength, sha256: sha, deletedAt: null }]);
    expect(await withUnit(other.unitId, () => prisma.storedFile.count())).toBe(0);

    // Den andra enheten kan inte ta bort filen. Tas den bort märks den som raderad i registret, och ligger kvar i lagret.
    expect(await other.run((db) => detachFile(db, file.id, "Någon annan"))).toBe(false);
    expect(await c.run((db) => detachFile(db, file.id, "Rut"))).toBe(true);
    expect(await fileInfo(file.pathname)).not.toBeNull();
    expect(await withUnit(c.unitId, () => prisma.storedFile.findFirstOrThrow({ select: { deletedByName: true, purgedAt: true } }))).toEqual({ deletedByName: "Rut", purgedAt: null });
    expect((await withUnit(c.unitId, () => prisma.storedFile.findFirstOrThrow())).deletedAt).not.toBeNull();
    expect(await withUnit(c.unitId, () => prisma.documentFile.count())).toBe(0);
    expect((await readdir(dir)).length).toBeGreaterThan(0);
  });
});
