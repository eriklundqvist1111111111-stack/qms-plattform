import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { addMonths, fromIso, toIso, todayIso } from "../dates";
import { prisma } from "../db";
import { fileInfo, newPathname, saveLocalFile } from "../files";
import { newPlaceCode } from "../places";
import { attachFile, detachFile, ownerOf, ownUploadPath, recordForUpload, removeStray } from "../../modules/equipment/files";
import { unscoped, withUnit } from "../scope";
import { checkEditSchema, checkSchema, equipmentSchema, recordSchema, recordSourceKey, SOURCE } from "../../modules/equipment/rules";
import { parseSheet } from "../../modules/equipment/import";
import { planImport, saveImport } from "../../modules/equipment/import-store";
import { messages as equipmentMessages } from "../../modules/equipment/messages";
import { loadEquipment } from "../../modules/equipment/store";
import { addCheck, addRecord, createEquipment, removeRecord, setCheckActive, setEquipmentActive, updateCheck, updateEquipment } from "../../modules/equipment/write";
import { dueItems, HOOKS, linkedTo, placeLinksFor, subjectsFor } from "../../modules/hook-registry";
import { createReport } from "../../modules/reports/report-write";
import { setUpCompany } from "../../packs/setup";

// Utrustningsregistret mot databasen: utrustningen, det som görs regelbundet, tillfällena och spärren,
// kopplingen till översikten, Året, guiden, påminnelserna, platserna och avvikelserna, och spärren mellan
// enheter. Körs med `npm run test:db`. Företagen är riktiga och blir kvar i testdatabasen.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const mail = (name: string) => `${name}-${stamp}@test.invalid`;
const today = todayIso();

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Verkstaden", name: "Anna", email: mail(name.toLowerCase()), pack: "general" });
  if (!made.ok) throw new Error(made.error);
  // Utrustning är inte med från början i paketet: modulen slås på för sig.
  const row = await unscoped(() => audited(actor, (db) => db.company.update({ where: { id: made.companyId }, data: { modules: { push: "equipment" } } })));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const by = { id: admin.id, name: admin.name, lang: "sv" as const };
  const hooks = HOOKS.equipment!;
  const facts = () => withUnit(made.unitId, () => hooks.facts!());
  const load = () => withUnit(made.unitId, () => loadEquipment(30));
  const item = async (itemName: string, fields: Record<string, string> = {}) => ((await run((db) => createEquipment(db, equipmentSchema.parse({ name: itemName, ...fields })))) as { id: string }).id;
  const check = async (equipmentId: string, checkName: string, fields: Record<string, string> = {}) => ((await run((db) => addCheck(db, by, equipmentId, checkSchema(today).parse({ name: checkName, months: "12", ...fields })))) as { id: string }).id;
  const record = (checkId: string, fields: Record<string, string> = {}) => run((db) => addRecord(db, by, checkId, recordSchema(today).parse({ doneAt: today, result: "ok", ...fields })));
  const ctx = { user: { unitId: made.unitId, id: admin.id }, lang: "sv" as const, now: new Date() } as Parameters<NonNullable<(typeof HOOKS)[string]["todo"]>>[0];
  return { ...made, row, admin, by, run, hooks, facts, load, item, check, record, ctx };
}

describe("registret", () => {
  it("samma namn kan finnas med olika märkning, och det som inte ändras sparas inte om", async () => {
    const c = await company("Utr1");
    expect(c.row.modules).toContain("equipment");
    const one = await c.item("Skjutmått", { tag: "M-001", ownerId: c.admin.id });
    await c.item("Skjutmått", { tag: "M-002" });
    expect(await c.run((db) => createEquipment(db, equipmentSchema.parse({ name: "skjutmått", tag: "m-001" })))).toBe("used");
    expect(await c.run((db) => createEquipment(db, equipmentSchema.parse({ name: "Våg", ownerId: "finns-inte" })))).toBe("user");
    expect(await c.run((db) => createEquipment(db, equipmentSchema.parse({ name: "Våg", placeId: "finns-inte" })))).toBe("place");
    expect(await c.run((db) => updateEquipment(db, one, equipmentSchema.parse({ name: "Skjutmått", tag: "M-002" })))).toBe("used");
    expect(await c.run((db) => updateEquipment(db, one, equipmentSchema.parse({ name: "Skjutmått", tag: "M-001", ownerId: c.admin.id })))).toBe("ok");
    expect(await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "Equipment" } })).toBe(2);
    expect((await c.load()).list.map((e) => e.label)).toEqual(["Skjutmått (M-001)", "Skjutmått (M-002)"]);
  });
});

describe("det som görs regelbundet, och spärren", () => {
  it("en ny kalibrering som aldrig är gjord spärrar utrustningen tills den är gjord", async () => {
    const c = await company("Utr2");
    const item = await c.item("Skjutmått", { tag: "M-001" });
    const calibration = await c.check(item, "Kalibrering", { blocks: "1" });
    const service = await c.check(item, "Service", { months: "6" });
    let e = (await c.load()).list[0]!;
    expect(e.checks.map((x) => [x.name, x.state.kind, x.late])).toEqual([["Kalibrering", "missing", true], ["Service", "missing", false]]);
    expect(e.blocking.map((x) => x.name)).toEqual(["Kalibrering"]);
    expect((await c.load()).total).toEqual({ blocked: 1, late: 1, soon: 0 });

    await c.record(calibration, { doneAt: addMonths(today, -2), note: "Mätcenter Norr", location: "Mappen Kalibrering" });
    await c.record(service, { nextAt: addMonths(today, 3) });
    e = (await c.load()).list[0]!;
    expect(e.checks.map((x) => [x.name, x.state.kind, x.state.next])).toEqual([["Kalibrering", "valid", addMonths(today, 10)], ["Service", "valid", addMonths(today, 3)]]);
    expect(e.blocking).toEqual([]);
    // Namnen står på raden, så att ändringsloggen går att läsa.
    const row = await withUnit(c.unitId, () => prisma.equipmentRecord.findFirstOrThrow({ where: { checkId: calibration } }));
    expect(row).toMatchObject({ equipmentName: "Skjutmått (M-001)", checkName: "Kalibrering", result: "ok", doneByName: "Anna", location: "Mappen Kalibrering" });
  });

  it("står det när det gjordes senast räknas nästa gång därifrån, och ett nytt intervall gäller från nästa tillfälle", async () => {
    const c = await company("Utr3");
    const item = await c.item("Motviktstruck", { tag: "T-01" });
    const inspection = await c.check(item, "Besiktning", { blocks: "1", lastAt: addMonths(today, -13) });
    let e = (await c.load()).list[0]!;
    // Gjord för 13 månader sedan med ett års intervall: har gått ut, och spärrar.
    expect(e.checks[0]).toMatchObject({ late: true, state: { kind: "expired", next: addMonths(today, -1) } });
    expect(e.blocking).toHaveLength(1);
    expect(await c.run((db) => updateCheck(db, inspection, checkEditSchema.parse({ name: "Besiktning", months: "24", blocks: "1" })))).toBe("ok");
    expect(await c.run((db) => updateCheck(db, inspection, checkEditSchema.parse({ name: "Besiktning", months: "24", blocks: "1" })))).toBe("ok");
    expect(await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "EquipmentCheck", rowId: inspection } })).toBe(2);
    // Det som redan är gjort behåller sitt datum.
    expect((await c.load()).list[0]!.checks[0]!.state.next).toBe(addMonths(today, -1));
    await c.record(inspection);
    e = (await c.load()).list[0]!;
    expect(e.checks[0]!.state).toEqual({ kind: "valid", next: addMonths(today, 24) });
    // Nytt namn på utrustningen och på det som görs följer med till raderna.
    await c.run((db) => updateEquipment(db, item, equipmentSchema.parse({ name: "Motviktstruck", tag: "T-02" })));
    await c.run((db) => updateCheck(db, inspection, checkEditSchema.parse({ name: "Årlig besiktning", months: "24", blocks: "1" })));
    expect((await withUnit(c.unitId, () => prisma.equipmentRecord.findMany())).map((r) => [r.equipmentName, r.checkName])).toEqual([["Motviktstruck (T-02)", "Årlig besiktning"], ["Motviktstruck (T-02)", "Årlig besiktning"]]);
  });

  it("ett underkännande spärrar, kan bli en åtgärd, och hävs av ett nytt godkänt tillfälle", async () => {
    const c = await company("Utr4");
    const item = await c.item("Mikrometer", { tag: "M-002" });
    const calibration = await c.check(item, "Kalibrering", { blocks: "1", lastAt: addMonths(today, -6) });
    const failed = (await c.record(calibration, { result: "failed", note: "Visar 0,03 mm fel.", nextAt: addMonths(today, 12), actionTitle: "Kontrollera det som har mätts sedan i somras" })) as { id: string };
    let e = (await c.load()).list[0]!;
    expect(e.checks[0]!.state).toEqual({ kind: "failed", next: null });
    expect(e.blocking).toHaveLength(1);
    const actions = await withUnit(c.unitId, () => prisma.action.findMany({ where: { source: SOURCE } }));
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ title: "Kontrollera det som har mätts sedan i somras", why: "Visar 0,03 mm fel.", sourceKey: recordSourceKey(failed.id), responsibleId: c.admin.id, priority: 1 });

    // Ett tillfälle som lagts in fel tas bort, med sin åtgärd: då gäller det förra igen.
    await c.run((db) => removeRecord(db, failed.id));
    expect(await withUnit(c.unitId, () => prisma.action.count({ where: { source: SOURCE } }))).toBe(0);
    e = (await c.load()).list[0]!;
    expect(e.checks[0]!.state.kind).toBe("valid");

    await c.record(calibration, { result: "failed", note: "Visar fel." });
    expect((await c.load()).list[0]!.blocking).toHaveLength(1);
    await c.record(calibration, { note: "Justerad och kalibrerad." });
    expect((await c.load()).list[0]!.blocking).toEqual([]);
    // Det som inte gäller längre räknas inte, och går inte att registrera.
    await c.run((db) => setCheckActive(db, calibration, false));
    e = (await c.load()).list[0]!;
    expect([e.checks.length, e.retired.map((x) => x.name)]).toEqual([0, ["Kalibrering"]]);
    expect(await c.record(calibration)).toBe("gone");
  });
});

describe("översikten, Året, påminnelserna och guiden", () => {
  it("spärrad utrustning brådskar, annat som har gått ut syns, och guiden ser när allt är i ordning", async () => {
    const c = await company("Utr5");
    const caliper = await c.item("Skjutmått", { tag: "M-001", ownerId: c.admin.id });
    const saw = await c.item("Bandsåg");
    expect(await c.hooks.todo!(c.ctx)).toEqual([]);
    expect(await c.hooks.badge!(c.ctx)).toBeNull();
    expect(await c.hooks.scheduled!(c.ctx)).toBeNull();
    expect(await c.facts()).toEqual([]);

    const calibration = await c.check(caliper, "Kalibrering", { blocks: "1", lastAt: addMonths(today, -14) });
    const service = await c.check(saw, "Service", { lastAt: addMonths(today, -13) });
    const todo = await c.hooks.todo!(c.ctx);
    expect(todo.map((t) => [t.title, t.text, t.href, t.urgent])).toEqual([
      ["Skjutmått (M-001) är spärrad", "Får inte användas förrän det är gjort: Kalibrering.", `/equipment/${caliper}`, true],
      ["Service för Bandsåg är inte i ordning", "Har gått ut", `/equipment/${saw}`, false],
    ]);
    expect(await c.hooks.badge!(c.ctx)).toEqual({ count: 2, label: "att se över", hot: true });
    const year = await c.hooks.scheduled!(c.ctx);
    expect(year!.items.map((i) => [i.name, i.nextAt, i.owner, i.detail])).toEqual([["Kalibrering: Skjutmått (M-001)", addMonths(today, -2), "Anna", "Spärrar"], ["Service: Bandsåg", addMonths(today, -1), null, ""]]);
    const due = (await withUnit(c.unitId, () => dueItems({ company: c.row }, "sv"))).filter((d) => d.key.startsWith("equipment:"));
    expect(due.map((d) => [d.title, d.ownerId, d.source])).toEqual([["Kalibrering: Skjutmått (M-001)", c.admin.id, "Utrustning"], ["Service: Bandsåg", null, "Utrustning"]]);
    expect(await c.facts()).toEqual([]);

    await c.record(calibration);
    await c.record(service);
    expect(await c.hooks.todo!(c.ctx)).toEqual([]);
    expect(await c.facts()).toEqual(["equipment.checked"]);
    // Den som inte används längre ger inga datum och ingen spärr.
    await c.run((db) => setEquipmentActive(db, saw, false));
    expect((await c.hooks.scheduled!(c.ctx))!.items.map((i) => i.name)).toEqual(["Kalibrering: Skjutmått (M-001)"]);
    expect(await c.record(service)).toBe("gone");
  });
});

describe("platsen och avvikelserna", () => {
  it("platsens QR-kod leder till utrustningen bara när det står någon där", async () => {
    const c = await company("Utr6");
    const place = await c.run((db) => db.place.create({ data: { name: "Lagret", code: newPlaceCode() } }));
    const links = () => placeLinksFor({ id: place.id, unitId: c.unitId, code: place.code, company: c.row }, "sv");
    expect((await links()).map((l) => l.key)).toEqual(["reports"]);
    const truck = await c.item("Motviktstruck", { tag: "T-01", placeId: place.id });
    expect((await links()).map((l) => [l.key, l.href, l.label])).toEqual([["reports", `/r/${place.code}`, expect.any(String)], ["equipment", `/u/${place.code}`, "Se om utrustningen får användas"]]);
    expect((await withUnit(c.unitId, () => loadEquipment(30, today, { placeId: place.id, active: true }))).active.map((e) => e.label)).toEqual(["Motviktstruck (T-01)"]);
    await c.run((db) => setEquipmentActive(db, truck, false));
    expect((await links()).map((l) => l.key)).toEqual(["reports"]);
  });

  it("en avvikelse kan gälla en utrustning, bara när båda modulerna är på", async () => {
    const c = await company("Utr7");
    const saw = await c.item("Bandsåg", { tag: "V-03" });
    const subjects = await withUnit(c.unitId, () => subjectsFor(c.row, "reports", "sv"));
    expect(subjects).toEqual([{ kind: "equipment", label: "Utrustning", none: "Ingen utrustning", items: [{ id: saw, name: "Bandsåg (V-03)" }] }]);
    expect(await withUnit(c.unitId, () => subjectsFor({ ...c.row, modules: c.row.modules.filter((k) => k !== "equipment") }, "reports", "sv"))).toEqual([]);
    await c.run((db) => createReport(db, { text: "Skyddet på bandsågen sitter löst.", place: null, reporterName: "Anna", source: "app", photos: [], subject: { kind: "equipment", id: saw, name: "Bandsåg (V-03)" } }));
    const linked = await withUnit(c.unitId, () => linkedTo(c.row, "equipment", "sv"));
    expect(linked[0]!.rows.map((r) => [r.subjectId, r.detail, r.open])).toEqual([[saw, "Skyddet på bandsågen sitter löst.", true]]);
    expect(linked[0]!.add.href(saw)).toBe(`/reports/new?subject=equipment:${saw}`);
    // Avvikelser om leverantörer blandas inte ihop med dem om utrustning.
    expect((await withUnit(c.unitId, () => linkedTo({ ...c.row, modules: [...c.row.modules, "suppliers"] }, "suppliers", "sv")))[0]!.rows).toEqual([]);
  });
});

describe("spärren mellan enheter", () => {
  it("utrustningen hålls isär mellan enheter", async () => {
    const a = await company("Utr8");
    const b = await company("Utr8b");
    const item = await a.item("Skjutmått", { tag: "M-001" });
    const check = await a.check(item, "Kalibrering", { blocks: "1" });
    expect(await withUnit(b.unitId, async () => [await prisma.equipment.count(), await prisma.equipmentCheck.count(), await prisma.equipmentRecord.count()])).toEqual([0, 0, 0]);
    expect(await b.hooks.todo!(b.ctx)).toEqual([]);
    expect(await b.facts()).toEqual([]);
    // Den andra enheten kan använda samma namn och märkning, och når inte den förstas rader.
    await b.item("Skjutmått", { tag: "M-001" });
    expect(await b.run((db) => addCheck(db, b.by, item, checkSchema(today).parse({ name: "Service", months: "12" })))).toBe("gone");
    expect(await b.record(check)).toBe("gone");
    expect(await b.run((db) => updateCheck(db, check, checkEditSchema.parse({ name: "Ändrad", months: "1" })))).toBe("gone");
    expect(await b.run((db) => updateEquipment(db, item, equipmentSchema.parse({ name: "Någon annans" })))).toBe("gone");
    expect(await b.run((db) => createEquipment(db, equipmentSchema.parse({ name: "Våg", ownerId: a.admin.id })))).toBe("user");
    await b.run((db) => setCheckActive(db, check, false));
    expect((await a.load()).list[0]!.blocking).toHaveLength(1);
  });
});

describe("biotekniklabbet: fler uppgifter, korta intervall och protokoll som fil", () => {
  beforeAll(async () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    process.env.FILE_STORE_DIR = await mkdtemp(path.join(tmpdir(), "qms-utrustning-"));
  });
  const addDays = (iso: string, n: number) => toIso(new Date(fromIso(iso).getTime() + n * 86_400_000));

  it("tillverkare, modell och serienummer sparas, och en kontroll var tionde dag får nästa dag räknad i dagar", async () => {
    const c = await company("Utr9");
    const item = await c.item("Inkubator", { tag: "BA 003", maker: "Heracell", model: "150i", serial: "471-1348" });
    expect(await c.load()).toMatchObject({ list: [{ maker: "Heracell", model: "150i", serial: "471-1348" }] });
    // Ändras bara serienumret sparas det, och det syns i ändringsloggen med sitt namn.
    expect(await c.run((db) => updateEquipment(db, item, equipmentSchema.parse({ name: "Inkubator", tag: "BA 003", maker: "Heracell", model: "150i", serial: "471-1349" })))).toBe("ok");
    const check = await c.check(item, "Mellanliggande kontroll", { months: "10", every: "day", lastAt: addDays(today, -8) });
    let row = (await c.load()).list[0]!.checks[0]!;
    expect(row).toMatchObject({ months: 10, every: "day" });
    // Gjord för åtta dagar sedan: nästa om två dagar. Varningstiden är högst halva intervallet (fem dagar).
    expect(row.state).toEqual({ kind: "soon", next: addDays(today, 2) });
    // Varje gång blir en egen rad: den förra skrivs aldrig över.
    await c.record(check);
    row = (await c.load()).list[0]!.checks[0]!;
    expect(row.state).toEqual({ kind: "valid", next: addDays(today, 10) });
    expect(row.records.map((r) => toIso(r.doneAt))).toEqual([today, addDays(today, -8)]);
    // Byts intervallet till två veckor gäller det från nästa gång.
    expect(await c.run((db) => updateCheck(db, check, checkEditSchema.parse({ name: "Mellanliggande kontroll", months: "2", every: "week" })))).toBe("ok");
    await c.record(check);
    expect((await c.load()).list[0]!.checks[0]!.state.next).toBe(addDays(today, 14));
    const exported = await withUnit(c.unitId, () => c.hooks.exports!({ lang: "sv", from: addDays(today, -30), to: today, warnDays: 30, pack: "general" }));
    expect(exported[0]!.rows[0]).toEqual(expect.arrayContaining(["Inkubator (BA 003)", "Var 2:e vecka", "Heracell", "150i", "471-1349"]));
    expect(exported[1]!.rows).toHaveLength(3);
  });

  it("protokollet bifogas som fil: en per tillfälle, bara på den egna enheten, och bara en fil som är det den heter", async () => {
    const c = await company("Utr10");
    const other = await company("Utr11");
    const item = await c.item("Våg", { tag: "BA 061" });
    const check = await c.check(item, "Kalibrering");
    const record = (await c.record(check)) as { id: string };
    const pdf = new TextEncoder().encode("%PDF-1.4 påhittad kalibreringsrapport");
    expect(await withUnit(c.unitId, () => recordForUpload(record.id))).toEqual({ id: record.id });
    expect(await withUnit(other.unitId, () => recordForUpload(record.id))).toBe("gone");

    const pathname = newPathname(c.unitId, ownerOf(record.id), "Rapport.pdf");
    expect(ownUploadPath(c.unitId, record.id, pathname)).toBe(true);
    expect(ownUploadPath(other.unitId, record.id, pathname)).toBe(false);
    expect(ownUploadPath(c.unitId, "ett-annat-tillfalle", pathname)).toBe(false);
    expect(ownUploadPath(c.unitId, record.id, `${pathname}/../x`)).toBe(false);
    const attach = (p: string, name = "Rapport.pdf", who = c) => who.run((db) => attachFile(db, who.unitId, who.by, record.id, p, name));
    expect(await attach(pathname)).toBe("missing");
    expect(await saveLocalFile(pathname, pdf)).toBe(true);
    expect(await attach(newPathname(other.unitId, ownerOf(record.id), "Rapport.pdf"))).toBe("bad");
    expect(await attach(pathname, "Rapport.exe")).toBe("bad");
    // Den andra enheten kan inte koppla en fil till den här enhetens tillfälle.
    expect(await attach(newPathname(other.unitId, ownerOf(record.id), "Rapport.pdf"), "Rapport.pdf", other)).toBe("gone");
    // En webbsida som heter .pdf tas inte emot, och tas bort ur lagringen.
    const fake = newPathname(c.unitId, ownerOf(record.id), "Falsk.pdf");
    expect(await saveLocalFile(fake, new TextEncoder().encode("<html><script>alert(1)</script></html>"))).toBe(true);
    expect(await attach(fake, "Falsk.pdf")).toBe("bad");
    expect(await fileInfo(fake)).toBeNull();

    expect(await attach(pathname)).toBe("ok");
    expect(await attach(pathname)).toBe("has-file");
    expect(await withUnit(c.unitId, () => recordForUpload(record.id))).toBe("has-file");
    // En sparad fil tas aldrig bort som om den hade blivit över.
    await withUnit(c.unitId, () => removeStray(pathname));
    expect(await fileInfo(pathname)).not.toBeNull();
    const file = await withUnit(c.unitId, () => prisma.equipmentFile.findFirstOrThrow());
    expect(file).toMatchObject({ recordId: record.id, label: `Våg (BA 061): Kalibrering ${today}`, name: "Rapport.pdf", type: "application/pdf", size: pdf.byteLength, uploadedByName: "Anna" });
    expect((await c.load()).list[0]!.checks[0]!.records[0]!.file).toEqual({ id: file.id, name: "Rapport.pdf", size: pdf.byteLength });
    expect(await withUnit(other.unitId, () => prisma.equipmentFile.count())).toBe(0);
    // Ändringsloggen säger vad som laddades upp, men visar aldrig var filen ligger.
    const entry = await unscoped(() => prisma.auditLog.findFirstOrThrow({ where: { companyId: c.companyId, tableName: "EquipmentFile" } }));
    const text = c.hooks.audit!(entry, "sv")!;
    expect(text.title).toBe(`Laddade upp filen Rapport.pdf till Våg (BA 061): Kalibrering ${today}`);
    expect(text.hidden).toContain("pathname");

    // Den andra enheten kan inte ta bort filen. Tas tillfället bort märks filen som raderad i registret (docs/fillagring.md).
    expect(await other.run((db) => detachFile(db, file.id))).toBe(false);
    expect(await withUnit(c.unitId, () => prisma.storedFile.findFirstOrThrow({ select: { kind: true, deletedAt: true } }))).toEqual({ kind: "utrustning", deletedAt: null });
    const gone = await c.run((db) => removeRecord(db, record.id, "Anna"));
    expect(gone).toBe(pathname);
    expect(await withUnit(c.unitId, () => prisma.equipmentFile.count())).toBe(0);
    expect(await fileInfo(pathname)).not.toBeNull();
    expect((await withUnit(c.unitId, () => prisma.storedFile.findFirstOrThrow({ where: { key: pathname } }))).deletedByName).toBe("Anna");
    // En ny fil på ett nytt tillfälle, som tas bort för sig.
    const second = (await c.record(check)) as { id: string };
    const p2 = newPathname(c.unitId, ownerOf(second.id), "Intyg.pdf");
    await saveLocalFile(p2, pdf);
    expect(await c.run((db) => attachFile(db, c.unitId, c.by, second.id, p2, "Intyg.pdf"))).toBe("ok");
    const f2 = await withUnit(c.unitId, () => prisma.equipmentFile.findFirstOrThrow());
    expect(await c.run((db) => detachFile(db, f2.id, "Anna"))).toBe(true);
    expect(await fileInfo(p2)).not.toBeNull();
    expect(await withUnit(c.unitId, () => prisma.storedFile.count({ where: { deletedAt: null } }))).toBe(0);
  });
});

describe("inläsning av historik från Excel", () => {
  const HEAD = ["Utrustning", "Märkning", "Tillverkare", "Vad", "Dag", "Resultat", "Nästa gång", "Utförd av", "Anteckning"];
  const rowsOf = (cells: (string | null)[][]) => {
    const res = parseSheet([HEAD, ...cells], equipmentMessages.sv, "2026-12-18");
    if ("fileError" in res) throw new Error(res.fileError);
    expect(res.errors).toEqual([]);
    return res.rows;
  };

  it("lägger upp utrustningen och det som görs regelbundet, sparar varje tillfälle för sig, och hoppar över det som redan finns", async () => {
    const c = await company("Utr12");
    const other = await company("Utr13");
    // Vågen finns redan, med en kalibrering inlagd.
    const scale = await c.item("Våg", { tag: "BA 061" });
    const calibration = await c.check(scale, "Kalibrering", { months: "3" });
    await c.record(calibration, { doneAt: "2026-10-14" });
    const rows = rowsOf([
      ["Våg", "BA 061", "SAUTER", "Kalibrering", "2026-07-14", "Pass", "2026-10-14", "julia@labbet.test", "ID 061a"],
      // Samma dag som redan finns: hoppas över.
      ["våg", "ba 061", "", "kalibrering", "2026-10-14", "Pass", "2027-01-14", "", ""],
      ["Inkubator", "BA 003", "Heracell", "Mellanliggande kontroll", "2026-11-28", "Fail", "", "", "Larmade"],
      ["Inkubator", "BA 003", "Heracell", "Mellanliggande kontroll", "2026-12-08", "Pass", "2026-12-18", "", ""],
      ["Inkubator", "BA 003", "Heracell", "Mellanliggande kontroll", "2026-11-18", "Pass", "2026-11-28", "", ""],
    ]);
    const plan = await withUnit(c.unitId, () => planImport(rows));
    expect(plan).toMatchObject({ skipped: 1, newEquipment: ["Inkubator (BA 003)"], newChecks: ["Inkubator (BA 003): Mellanliggande kontroll"] });
    expect(plan.rows).toHaveLength(4);
    // Planen ändrar inget, och den andra enheten ser inget av det som finns här.
    expect((await c.load()).list).toHaveLength(1);
    expect(await withUnit(other.unitId, () => planImport(rows))).toMatchObject({ skipped: 0, newEquipment: ["Våg (BA 061)", "Inkubator (BA 003)"] });

    expect(await c.run((db) => saveImport(db, rows, c.by))).toEqual({ imported: 4, skipped: 1, equipment: 1 });
    const list = (await c.load()).list;
    expect(list.map((e) => [e.label, e.maker])).toEqual([["Inkubator (BA 003)", "Heracell"], ["Våg (BA 061)", ""]]);
    const incubator = list[0]!.checks[0]!;
    // Intervallet kommer från det senaste tillfället i filen (tio dagar), och det som läggs upp spärrar inte.
    expect(incubator).toMatchObject({ name: "Mellanliggande kontroll", months: 10, every: "day", blocks: false });
    // Hela historiken finns, den senaste först, och inget skrevs över.
    expect(incubator.records.map((r) => [toIso(r.doneAt), r.result, r.nextAt ? toIso(r.nextAt) : null, r.note])).toEqual([["2026-12-08", "ok", "2026-12-18", ""], ["2026-11-28", "failed", null, "Larmade"], ["2026-11-18", "ok", "2026-11-28", ""]]);
    const scaleRecords = list[1]!.checks[0]!.records;
    expect(scaleRecords.map((r) => [toIso(r.doneAt), r.doneByName, r.doneById === null])).toEqual([["2026-10-14", "Anna", false], ["2026-07-14", "julia@labbet.test", true]]);
    // Vågens intervall ändras inte av filen: den fanns redan.
    expect(list[1]!.checks[0]).toMatchObject({ months: 3, every: "month" });

    // Samma fil en gång till: allt finns redan.
    expect(await c.run((db) => saveImport(db, rows, c.by))).toEqual({ imported: 0, skipped: 5, equipment: 0 });
    expect(await withUnit(c.unitId, () => prisma.equipmentRecord.count())).toBe(5);
    expect(await withUnit(other.unitId, () => prisma.equipment.count())).toBe(0);
    // Städar: datumen i filen går ut, och ska inte ge påminnelser i andra tester.
    for (const e of list) await c.run((db) => setEquipmentActive(db, e.id, false));
  });
});
