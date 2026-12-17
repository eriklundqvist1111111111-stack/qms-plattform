import { describe, expect, it } from "vitest";
import { addPerson } from "../accounts";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { addMonths, fromIso, toIso, todayIso } from "../dates";
import { prisma } from "../db";
import { MESSAGES } from "../i18n";
import { unscoped, withUnit } from "../scope";
import { auditWords } from "../../modules/audit-words";
import { acknowledge, ackState, readerChoice, setMustRead, setReaders, toAcknowledge } from "../../modules/documents/acks";
import { activateDue, approveVersion, createDraft, returnDraft, submitDraft, updateDraft, withdrawDraft } from "../../modules/documents/approval";
import { expired, keepYears, purgeExpired, restoreDoc, setKeepYears, withdrawDoc } from "../../modules/documents/lifecycle";
import { startDue } from "../../modules/documents/start-due";
import { dueItems } from "../../modules/hook-registry";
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
    expect(await c.read(() => toAcknowledge(kim.id))).toEqual([{ id: c.doc.id, code: "RUT-1", title: "Rutin för hämtning", before: null }]);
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
    expect(file.rows.map((r) => r.slice(-5))).toEqual([["Ny leverantör av kärl", "Avsnitt 3 och 4", "Kim", "Omar", null]]);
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

  it("en version som gäller från ett senare datum väntar på sin dag, och läses före det", async () => {
    const c = await company("Ogon4");
    const kim = await c.person("Kim", "STAFF");
    const omar = await c.person("Omar", "ADMIN");
    const later = addMonths(today, 1);
    const day = new Date(`${later}T09:00:00Z`);
    const stages = () => c.read(async () => (await prisma.documentVersion.findMany({ where: { documentId: c.doc.id }, orderBy: { version: "asc" } })).map((v) => [v.version, v.stage, toIso(v.signedAt), v.obsoleteAt ? toIso(v.obsoleteAt) : null]));
    await c.run((db) => setMustRead(db, c.doc.id, true));
    // Alla har läst den gällande versionen.
    for (const p of [kim, omar, c.rut]) expect(await c.run((db) => acknowledge(db, c.doc.id, p))).toBe("ok");
    expect(await c.read(() => toAcknowledge(kim.id))).toEqual([]);

    expect(await c.run((db) => createDraft(db, c.doc.id, { ...draft, validFrom: later }, kim))).toBe("ok");
    const v2 = await c.read(() => prisma.documentVersion.findFirstOrThrow({ where: { documentId: c.doc.id, stage: "draft" } }));
    expect(await c.run((db) => submitDraft(db, v2.id, kim))).toBe("ok");
    // Ett utkast ska ingen läsa än.
    expect(await c.read(() => toAcknowledge(omar.id))).toEqual([]);
    expect(await c.run((db) => approveVersion(db, v2.id, omar))).toBe("ok");
    // Godkänd, men den förra gäller till dagen kommer. Registret visar fortfarande version 1.
    expect(await stages()).toEqual([["1", "approved", "2026-06-01", null], ["2", "scheduled", later, null]]);
    expect(await c.read(async () => (await registerRows(30, m)).map((r) => r.version))).toEqual(["1"]);
    expect(await c.read(async () => (await pendingVersions()).map((p) => [p.version, p.stage]))).toEqual([["2", "scheduled"]]);
    // Ett nytt utkast går inte att börja på så länge en version väntar.
    expect(await c.run((db) => createDraft(db, c.doc.id, { ...draft, version: "3" }, kim))).toBe("has-pending");

    // Den nya versionen ska läsas före dagen, och det är den som kvitteras.
    expect(await c.read(() => toAcknowledge(kim.id))).toEqual([{ id: c.doc.id, code: "RUT-1", title: "Rutin för hämtning", before: later }]);
    expect(await c.run((db) => acknowledge(db, c.doc.id, kim))).toBe("ok");
    expect(await c.read(() => toAcknowledge(kim.id))).toEqual([]);
    expect(await c.read(() => ackState(v2.id))).toMatchObject({ missing: ["Omar", "Rut"], users: { done: 1, total: 3 } });

    // Före dagen händer inget. På dagen börjar versionen gälla, och den förra ersätts samma dag.
    expect(await c.read(() => startDue())).toBe(0);
    expect(await c.run((db) => activateDue(db))).toBe(0);
    expect(await c.read(() => startDue(day))).toBe(1);
    expect(await c.read(() => startDue(day))).toBe(0);
    expect(await stages()).toEqual([["1", "approved", "2026-06-01", later], ["2", "approved", later, null]]);
    expect(await c.read(async () => (await registerRows(30, m, {}, later)).map((r) => [r.version, r.reviewAt]))).toEqual([["2", addMonths(later, 24)]]);
    // Kvittensen följer med versionen: den som läste före dagen behöver inte läsa igen.
    expect(await c.read(() => toAcknowledge(kim.id))).toEqual([]);
    expect(await c.read(() => toAcknowledge(omar.id))).toEqual([{ id: c.doc.id, code: "RUT-1", title: "Rutin för hämtning", before: null }]);

    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "DocumentVersion" }, orderBy: { seq: "asc" } }));
    const titles = log.map((e) => describeEntry(e, auditWords(MESSAGES.sv, "sv", "general")).title);
    expect(titles.slice(-3)).toEqual([`Godkände version 2 av RUT-1, som börjar gälla ${later}`, "Version 1 av RUT-1 ersattes", "Version 2 av RUT-1 började gälla"]);
    expect(log.at(-1)!.actorName).toBe("System");
    await c.run((db) => setMustRead(db, c.doc.id, false));
  });

  it("en godkänd version som väntar kan tas bort av den ansvariga, och ett datum som har passerat blir dagen den godkänns", async () => {
    const c = await company("Ogon5");
    const kim = await c.person("Kim", "STAFF");
    const omar = await c.person("Omar", "ADMIN");
    const later = addMonths(today, 2);
    expect(await c.run((db) => createDraft(db, c.doc.id, { ...draft, validFrom: later }, kim))).toBe("ok");
    const v2 = await c.read(() => prisma.documentVersion.findFirstOrThrow({ where: { stage: "draft" } }));
    await c.run((db) => submitDraft(db, v2.id, kim));
    await c.run((db) => approveVersion(db, v2.id, omar));
    expect(await c.run((db) => withdrawDraft(db, v2.id))).toBeNull();
    expect(await c.run((db) => withdrawDraft(db, v2.id, true))).toEqual({ pathname: null });
    // Utkastet skrevs med ett datum som hinner passera innan det godkänns.
    expect(await c.run((db) => createDraft(db, c.doc.id, { ...draft, validFrom: "2026-01-01" }, kim))).toBe("ok");
    const again = await c.read(() => prisma.documentVersion.findFirstOrThrow({ where: { stage: "draft" } }));
    await c.run((db) => submitDraft(db, again.id, kim));
    expect(await c.run((db) => approveVersion(db, again.id, omar))).toBe("ok");
    expect(await c.read(() => prisma.documentVersion.findFirstOrThrow({ where: { id: again.id }, select: { stage: true, signedAt: true } }))).toEqual({ stage: "approved", signedAt: fromIso(today) });
  });

  it("utvalda läsare: bara de ska kvittera", async () => {
    const c = await company("Ogon6");
    const other = await company("Ogon7");
    const kim = await c.person("Kim", "STAFF");
    const omar = await c.person("Omar", "ADMIN");
    const stranger = await other.person("Främling", "STAFF");
    await c.run((db) => setMustRead(db, c.doc.id, true));
    expect((await c.read(() => ackState(c.doc.versionId))).users.total).toBe(3);
    expect(await c.read(() => readerChoice(c.doc.id))).toMatchObject({ people: [{ name: "Kim" }, { name: "Omar" }, { name: "Rut" }], chosen: [] });

    // Någon från ett annat företag går inte att välja.
    expect(await c.run((db) => setReaders(db, c.doc.id, [kim.id, stranger.id]))).toBe("ok");
    expect((await c.read(() => readerChoice(c.doc.id))).chosen).toEqual([kim.id]);
    expect(await c.read(() => ackState(c.doc.versionId))).toMatchObject({ missing: ["Kim"], users: { done: 0, total: 1 } });
    expect(await c.read(() => toAcknowledge(kim.id))).toHaveLength(1);
    expect(await c.read(() => toAcknowledge(omar.id))).toEqual([]);
    expect(await other.run((db) => setReaders(db, c.doc.id, [stranger.id]))).toBe("gone");

    // Bara det som ändras skrivs: Kim står kvar, Omar läggs till.
    expect(await c.run((db) => setReaders(db, c.doc.id, [kim.id, omar.id]))).toBe("ok");
    expect(await c.read(() => toAcknowledge(omar.id))).toHaveLength(1);
    // Tillbaka till alla.
    expect(await c.run((db) => setReaders(db, c.doc.id, []))).toBe("ok");
    expect((await c.read(() => ackState(c.doc.versionId))).users.total).toBe(3);
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "DocumentReader" }, orderBy: { seq: "asc" } }));
    expect(log.map((e) => describeEntry(e, auditWords(MESSAGES.sv, "sv", "general")).title).sort()).toEqual(["Kim ska inte längre läsa RUT-1", "Kim ska läsa RUT-1", "Omar ska inte längre läsa RUT-1", "Omar ska läsa RUT-1"]);
    await c.run((db) => setMustRead(db, c.doc.id, false));
  });

  it("ett indraget dokument försvinner ur registret och påminnelserna, och går att ta tillbaka", async () => {
    const c = await company("Ogon8");
    const other = await company("Ogon9");
    const kim = await c.person("Kim", "STAFF");
    const codes = (filter = {}) => c.read(async () => (await registerRows(30, m, filter)).map((r) => [r.code, r.status.label]));
    const due = () => c.read(async () => (await dueItems({ company: c.row }, "sv")).filter((d) => d.key.startsWith("document:")).length);
    await c.run((db) => setMustRead(db, c.doc.id, true));
    expect(await due()).toBe(1);

    // Inte medan en ny version väntar, och inte från ett annat företag.
    await c.run((db) => createDraft(db, c.doc.id, draft, kim));
    expect(await c.run((db) => withdrawDoc(db, c.doc.id, "Maskinen är såld", c.rut))).toBe("pending");
    await c.run(async (db) => withdrawDraft(db, (await db.documentVersion.findFirstOrThrow({ where: { stage: "draft" } })).id));
    expect(await other.run((db) => withdrawDoc(db, c.doc.id, "Maskinen är såld", c.rut))).toBe("gone");
    expect(await c.run((db) => withdrawDoc(db, c.doc.id, "Maskinen är såld", c.rut))).toBe("ok");
    expect(await c.run((db) => withdrawDoc(db, c.doc.id, "En gång till", c.rut))).toBe("already");

    // Borta ur registret, påminnelserna och det som ska kvitteras. Kvar bland de ersatta, som Indraget.
    expect(await codes()).toEqual([]);
    expect(await codes({ obsolete: true })).toEqual([["RUT-1", "Indraget"]]);
    expect(await due()).toBe(0);
    expect(await c.read(() => toAcknowledge(kim.id))).toEqual([]);
    expect(await c.run((db) => acknowledge(db, c.doc.id, kim))).toBe("gone");
    // Ett indraget dokument får inga nya versioner och inga filer.
    expect(await c.run((db) => createDraft(db, c.doc.id, draft, kim))).toBe("gone");
    expect(await c.read(() => versionForUpload(c.doc.versionId))).toBe("locked");

    expect(await other.run((db) => restoreDoc(db, c.doc.id))).toBe("gone");
    expect(await c.run((db) => restoreDoc(db, c.doc.id))).toBe("ok");
    expect(await c.run((db) => restoreDoc(db, c.doc.id))).toBe("gone");
    expect(await codes()).toHaveLength(1);
    expect(await due()).toBe(1);
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "Document", operation: "UPDATE" }, orderBy: { seq: "asc" } }));
    expect(log.map((e) => describeEntry(e, auditWords(MESSAGES.sv, "sv", "general")).title).slice(-2)).toEqual(["Drog in dokumentet RUT-1", "Tog tillbaka dokumentet RUT-1"]);
    await c.run((db) => setMustRead(db, c.doc.id, false));
  });

  it("spartiden: det som har passerat sin tid listas, och rensas bara av den som ber om det", async () => {
    const c = await company("Ogon10");
    const other = await company("Ogon11");
    expect(await c.read(() => keepYears())).toBe(0);
    await c.run((db) => setKeepYears(db, 7));
    expect(await c.read(() => keepYears())).toBe(0);
    await c.run((db) => setKeepYears(db, 3));
    await c.run((db) => setKeepYears(db, 3));
    expect(await c.read(() => keepYears())).toBe(3);
    expect(await other.read(() => keepYears())).toBe(0);

    // Version 1 ersattes för fyra år sedan, version 2 i fjol. Ett annat dokument drogs in för fyra år sedan.
    const ids = await c.run(async (db) => {
      await db.documentVersion.update({ where: { id: c.doc.versionId }, data: { obsoleteAt: fromIso(addMonths(today, -48)) } });
      const v2 = await db.documentVersion.create({ data: { documentId: c.doc.id, version: "2", validMonths: 12, signedAt: fromIso(addMonths(today, -48)), reviewAt: fromIso(addMonths(today, -36)), obsoleteAt: fromIso(addMonths(today, -12)) } });
      const v3 = await db.documentVersion.create({ data: { documentId: c.doc.id, version: "3", validMonths: 12, signedAt: fromIso(addMonths(today, -12)), reviewAt: fromIso(today) } });
      const area = await db.documentArea.findFirstOrThrow();
      const type = await db.documentType.findFirstOrThrow();
      const old = await db.document.create({ data: { code: "GAM-1", title: "Gammal maskin", areaId: area.id, typeId: type.id, withdrawnAt: fromIso(addMonths(today, -48)), withdrawReason: "Såld" } });
      await db.documentVersion.create({ data: { documentId: old.id, version: "1", validMonths: 12, signedAt: fromIso("2020-01-01"), reviewAt: fromIso("2021-01-01") } });
      const recent = await db.document.create({ data: { code: "NY-1", title: "Nyss indragen", areaId: area.id, typeId: type.id, withdrawnAt: fromIso(today), withdrawReason: "Byttes" } });
      await db.documentVersion.create({ data: { documentId: recent.id, version: "1", validMonths: 12, signedAt: fromIso("2020-01-01"), reviewAt: fromIso("2021-01-01"), obsoleteAt: fromIso("2020-06-01") } });
      return { v2: v2.id, v3: v3.id, old: old.id, recent: recent.id };
    });
    const list = await c.read(() => expired(3));
    expect(list.versions.map((v) => [v.code, v.version, v.until])).toEqual([["RUT-1", "1", addMonths(today, -12)]]);
    expect(list.documents.map((d) => [d.code, d.until])).toEqual([["GAM-1", addMonths(today, -12)]]);
    // Utan spartid, och hos ett annat företag, finns inget att rensa.
    expect(await c.read(() => expired(0))).toEqual({ versions: [], documents: [] });
    expect(await other.run((db) => purgeExpired(db, 3))).toEqual({ versions: 0, documents: 0, files: [] });
    expect(await c.read(() => prisma.documentVersion.count())).toBe(5);

    expect(await c.run((db) => purgeExpired(db, 3))).toEqual({ versions: 1, documents: 1, files: [] });
    // Kvar: version 2 och 3 av dokumentet som används, och det nyss indragna med sin gamla version.
    expect((await c.read(() => prisma.documentVersion.findMany({ select: { id: true } }))).map((v) => v.id).sort()).toEqual(expect.arrayContaining([ids.v2, ids.v3]));
    expect(await c.read(() => prisma.documentVersion.count())).toBe(3);
    expect((await c.read(() => prisma.document.findMany({ select: { code: true }, orderBy: { code: "asc" } }))).map((d) => d.code)).toEqual(["NY-1", "RUT-1"]);
    expect(await c.run((db) => purgeExpired(db, 3))).toEqual({ versions: 0, documents: 0, files: [] });
    // Ändringsloggen har kvar det som rensades.
    expect(await unscoped(() => prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "Document", operation: "DELETE" } }))).toBe(1);
  });
});
