import { describe, expect, it } from "vitest";
import { addPerson } from "../accounts";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { addMonths, fromIso, toIso, todayIso } from "../dates";
import { prisma } from "../db";
import { MESSAGES } from "../i18n";
import { unscoped, withUnit } from "../scope";
import { auditWords } from "../../modules/audit-words";
import { ackState, setMustRead, toAcknowledge } from "../../modules/documents/acks";
import { approveVersion, createDraft, returnDraft, submitDraft, updateDraft, withdrawDraft } from "../../modules/documents/approval";
import { versionForUpload } from "../../modules/documents/files";
import { messages } from "../../modules/documents/messages";
import { pendingVersions, registerRows } from "../../modules/documents/store";
import { exportsFor } from "../../modules/hook-registry";
import { setUpCompany } from "../../packs/setup";

// Fyra ögon på dokumentens versioner, nivån Utökad (docs/dokument.md): ett utkast gäller inte, den som skrev kan
// inte godkänna själv, och först när en annan ansvarig har godkänt blir versionen gällande. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const today = todayIso();
const m = messages.sv;

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Enheten", name: "Rut", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "general" });
  if (!made.ok) throw new Error(made.error);
  const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const read = <T>(fn: () => Promise<T>) => withUnit(made.unitId, fn);
  const person = async (n: string, role: "ADMIN" | "STAFF") => {
    const added = await addPerson(actor, made.unitId, { name: n, email: `${n.toLowerCase()}-${name.toLowerCase()}-${stamp}@test.invalid`, role });
    if (!added.ok) throw new Error(added.error);
    return { id: added.userId, name: n };
  };
  const admin = await read(() => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const doc = await run(async (db) => {
    const area = await db.documentArea.findFirstOrThrow();
    const type = await db.documentType.findFirstOrThrow();
    const d = await db.document.create({ data: { code: "RUT-1", title: "Rutin för hämtning", areaId: area.id, typeId: type.id } });
    const v = await db.documentVersion.create({ data: { documentId: d.id, version: "1", validMonths: 12, signedAt: fromIso("2026-06-01"), reviewAt: fromIso("2027-06-01") } });
    return { id: d.id, versionId: v.id };
  });
  return { ...made, row, run, read, person, rut: { id: admin.id, name: admin.name }, doc };
}

const draft = { version: "2", validMonths: 24, reason: "Ny leverantör av kärl", changes: "Avsnitt 3" };

describe("fyra ögon på dokumentens versioner", () => {
  it("ett utkast gäller inte, och blir gällande först när en annan ansvarig har godkänt", async () => {
    const c = await company("Ogon1");
    const kim = await c.person("Kim", "STAFF");
    const omar = await c.person("Omar", "ADMIN");
    const pending = () => c.read(async () => (await pendingVersions()).map((p) => [p.document.code, p.version, p.stage]));
    const register = () => c.read(async () => (await registerRows(30, m)).map((r) => [r.code, r.version, r.reason, r.author, r.approver]));

    // Numret ska vara högre än den gällande versionens, och bara ett utkast åt gången.
    expect(await c.run((db) => createDraft(db, c.doc.id, { ...draft, version: "1" }, kim))).toBe("version-low");
    expect(await c.run((db) => createDraft(db, "finns-inte", draft, kim))).toBe("gone");
    expect(await c.run((db) => createDraft(db, c.doc.id, draft, kim))).toBe("ok");
    expect(await c.run((db) => createDraft(db, c.doc.id, { ...draft, version: "3" }, omar))).toBe("has-pending");
    expect(await pending()).toEqual([["RUT-1", "2", "draft"]]);

    // Den gällande versionen är orörd: registret, kvittenserna och filerna ser bara version 1.
    expect(await register()).toEqual([["RUT-1", "1", "", "", ""]]);
    await c.run((db) => setMustRead(db, c.doc.id, true));
    expect(await c.read(() => toAcknowledge(kim.id))).toEqual([{ id: c.doc.id, code: "RUT-1", title: "Rutin för hämtning" }]);
    expect((await c.read(() => ackState(c.doc.versionId))).users.total).toBe(3);
    await c.run((db) => setMustRead(db, c.doc.id, false));

    // Bara den som skrev ändrar utkastet och lämnar det till granskning.
    const v2 = await c.read(() => prisma.documentVersion.findFirstOrThrow({ where: { documentId: c.doc.id, stage: "draft" } }));
    expect(await c.run((db) => updateDraft(db, v2.id, { ...draft, changes: "Avsnitt 3 och 4" }, omar))).toBe("gone");
    expect(await c.run((db) => updateDraft(db, v2.id, { ...draft, version: "1" }, kim))).toBe("version-low");
    expect(await c.run((db) => updateDraft(db, v2.id, { ...draft, changes: "Avsnitt 3 och 4" }, kim))).toBe("ok");
    // En fil får laddas upp till utkastet, men inte till en godkänd version (nivån Utökad).
    expect(await c.read(() => versionForUpload(v2.id, true))).toMatchObject({ id: v2.id });
    expect(await c.read(() => versionForUpload(c.doc.versionId, true))).toBe("locked");
    expect(await c.read(() => versionForUpload(c.doc.versionId))).toMatchObject({ id: c.doc.versionId });

    // Ett utkast går inte att godkänna. Det lämnas först till granskning.
    expect(await c.run((db) => approveVersion(db, v2.id, omar))).toBe("gone");
    expect(await c.run((db) => submitDraft(db, v2.id, omar))).toBe("gone");
    expect(await c.run((db) => submitDraft(db, v2.id, kim))).toBe("ok");
    expect(await c.run((db) => updateDraft(db, v2.id, draft, kim))).toBe("gone");
    expect(await c.read(() => versionForUpload(v2.id, true))).toBe("locked");
    expect(await pending()).toEqual([["RUT-1", "2", "review"]]);

    // Granskaren skickar tillbaka, den som skrev rättar och lämnar in igen.
    expect(await c.run((db) => returnDraft(db, v2.id, "Avsnitt 4 saknar ansvarig", kim))).toBe("own");
    expect(await c.run((db) => returnDraft(db, v2.id, "Avsnitt 4 saknar ansvarig", omar))).toBe("ok");
    expect(await c.read(() => prisma.documentVersion.findFirstOrThrow({ where: { id: v2.id }, select: { stage: true, returnNote: true, submittedAt: true } }))).toEqual({ stage: "draft", returnNote: "Avsnitt 4 saknar ansvarig", submittedAt: null });
    expect(await c.run((db) => submitDraft(db, v2.id, kim))).toBe("ok");

    // Den som skrev kan aldrig godkänna själv. En annan gör det, och då byts den gällande versionen.
    expect(await c.run((db) => approveVersion(db, v2.id, kim))).toBe("own");
    expect(await register()).toEqual([["RUT-1", "1", "", "", ""]]);
    expect(await c.run((db) => approveVersion(db, v2.id, omar))).toBe("ok");
    expect(await c.run((db) => approveVersion(db, v2.id, omar))).toBe("gone");
    expect(await register()).toEqual([["RUT-1", "2", "Ny leverantör av kärl", "Kim", "Omar"]]);
    expect(await pending()).toEqual([]);
    const versions = await c.read(() => prisma.documentVersion.findMany({ where: { documentId: c.doc.id }, orderBy: { version: "asc" }, select: { version: true, stage: true, obsoleteAt: true, signedAt: true, reviewAt: true, returnNote: true } }));
    expect(versions.map((v) => [v.version, v.stage, v.obsoleteAt ? toIso(v.obsoleteAt) : null])).toEqual([["1", "approved", today], ["2", "approved", null]]);
    // Dagen då versionen börjar gälla är dagen då den godkändes.
    expect([toIso(versions[1]!.signedAt), toIso(versions[1]!.reviewAt), versions[1]!.returnNote]).toEqual([today, addMonths(today, 24), ""]);
    // En underskrift av var och en. Den första (innan utkastet skickades tillbaka) är ersatt.
    expect((await c.read(() => prisma.documentSignature.findMany({ where: { versionId: v2.id }, orderBy: { signedAt: "asc" } }))).map((s) => [s.role, s.name, s.label])).toEqual([["author", "Kim", "RUT-1 v2"], ["approver", "Omar", "RUT-1 v2"]]);

    // Revisionsmappen har orsaken och underskrifterna, och ändringsloggen går att läsa.
    const files = await c.read(() => exportsFor(c.row, { lang: "sv", from: addMonths(today, -1), to: today, warnDays: 30, pack: c.row.pack }));
    const file = files.find((f) => f.name === "Dokument")!;
    expect(file.rows.map((r) => r.slice(-4))).toEqual([["Ny leverantör av kärl", "Avsnitt 3 och 4", "Kim", "Omar"]]);
    for (const r of file.rows) expect(r.length).toBe(file.columns.length);
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: { in: ["DocumentVersion", "DocumentSignature"] } }, orderBy: { seq: "asc" } }));
    expect(log.map((e) => describeEntry(e, auditWords(MESSAGES.sv, "sv", "general")).title)).toEqual([
      "Registrerade version 1 av RUT-1",
      "Skrev ett utkast till version 2 av RUT-1",
      "Rättade version 2 av RUT-1",
      "Lämnade version 2 av RUT-1 till granskning",
      "Kim skrev under RUT-1 v2 som den som skrev",
      "Skickade tillbaka version 2 av RUT-1",
      "Lämnade version 2 av RUT-1 till granskning",
      "Underskriften av Kim på RUT-1 v2 togs bort",
      "Kim skrev under RUT-1 v2 som den som skrev",
      "Godkände version 2 av RUT-1",
      "Version 1 av RUT-1 ersattes",
      "Omar skrev under RUT-1 v2 som den som godkände",
    ]);
  });

  it("ett utkast kan tas bort, och ett annat företag kommer inte åt det", async () => {
    const c = await company("Ogon2");
    const other = await company("Ogon3");
    const kim = await c.person("Kim", "STAFF");
    expect(await c.run((db) => createDraft(db, c.doc.id, draft, kim))).toBe("ok");
    const v2 = await c.read(() => prisma.documentVersion.findFirstOrThrow({ where: { stage: "draft" } }));
    // Spärren: det andra företaget ser inget utkast och kan inte röra det.
    expect(await other.read(() => pendingVersions())).toEqual([]);
    expect(await other.run((db) => submitDraft(db, v2.id, kim))).toBe("gone");
    expect(await other.run((db) => withdrawDraft(db, v2.id))).toBeNull();
    // En godkänd version tas inte bort den här vägen.
    expect(await c.run((db) => withdrawDraft(db, c.doc.versionId))).toBeNull();
    expect(await c.run((db) => submitDraft(db, v2.id, kim))).toBe("ok");
    expect(await c.run((db) => withdrawDraft(db, v2.id))).toEqual({ pathname: null });
    expect(await c.read(() => prisma.documentSignature.count())).toBe(0);
    expect(await c.read(async () => (await registerRows(30, m)).map((r) => r.version))).toEqual(["1"]);
    // Sedan går det att börja om.
    expect(await c.run((db) => createDraft(db, c.doc.id, draft, kim))).toBe("ok");
    expect(await c.run(async (db) => withdrawDraft(db, (await db.documentVersion.findFirstOrThrow({ where: { stage: "draft" } })).id))).toEqual({ pathname: null });
  });
});
