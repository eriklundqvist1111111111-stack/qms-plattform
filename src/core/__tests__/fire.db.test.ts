import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { addMonths, fromIso, todayIso } from "../dates";
import { prisma } from "../db";
import { unscoped, withUnit } from "../scope";
import { fireContent } from "../../modules/fire/content-for";
import { drillSchema, drillSourceKey, SOURCE } from "../../modules/fire/rules";
import { saveDrill, saveInfo } from "../../modules/fire/write";
import { dueItems, HOOKS } from "../../modules/hook-registry";
import { avState } from "../../modules/reports/rules";
import { createReport } from "../../modules/reports/report-write";
import { setUpCompany } from "../../packs/setup";

// Brandskyddet mot databasen: så har vi det, utrymningsövningarna, kopplingen till guiden och
// påminnelserna, och spärren mellan enheter. Dessutom fälten om Arbetsmiljöverket på en avvikelse.
// Körs med `npm run test:db`. Företagen är riktiga och blir kvar i testdatabasen.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const mail = (name: string) => `${name}-${stamp}@test.invalid`;
const today = todayIso();

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Verkstaden", name: "Anna", email: mail(name.toLowerCase()), pack: "general" });
  if (!made.ok) throw new Error(made.error);
  const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const facts = () => withUnit(made.unitId, () => HOOKS.fire!.facts!());
  const drill = (fields: Record<string, unknown>) => drillSchema(fireContent(row.pack).drill.map((d) => d.key), today).parse({ checks: [], people: "8", ...fields });
  return { ...made, row, by: { id: admin.id, name: admin.name, lang: "sv" as const }, run, facts, drill };
}

describe("så har vi det", () => {
  it("fylls i del för del, en rad per enhet, och guiden ser ansvaret och reglerna", async () => {
    const c = await company("Brand1");
    expect(c.row.modules).toContain("fire");
    expect(await c.facts()).toEqual([]);
    await c.run((db) => saveInfo(db, { owner: "shared", ownerNote: "", landlord: "Lindens Fastigheter", leadName: "" }));
    // Delat ansvar räknas först när det står vem som sköter vad.
    expect(await c.facts()).toEqual([]);
    await c.run((db) => saveInfo(db, { owner: "shared", ownerNote: "Hyresvärden sköter larmet.", landlord: "Lindens Fastigheter", leadName: "" }));
    expect(await c.facts()).toEqual(["fire.responsibility"]);
    await c.run((db) => saveInfo(db, { rules: "Inga levande ljus." }));
    await c.run((db) => saveInfo(db, { equipment: "Släckare vid entrén." }));
    // Samma text en gång till: ingen ny rad i ändringsloggen.
    await c.run((db) => saveInfo(db, { equipment: "Släckare vid entrén." }));
    expect(await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "FireInfo" } })).toBe(4);
    expect(await withUnit(c.unitId, () => prisma.fireInfo.count())).toBe(1);
    const info = await withUnit(c.unitId, () => prisma.fireInfo.findFirstOrThrow());
    // En del som sparas rör inte de andra.
    expect(info).toMatchObject({ owner: "shared", ownerNote: "Hyresvärden sköter larmet.", landlord: "Lindens Fastigheter", rules: "Inga levande ljus.", equipment: "Släckare vid entrén.", assembly: "" });
    expect((await c.facts()).sort()).toEqual(["fire.responsibility", "fire.rules"]);
  });

  it("en utbildning räknas i tre år, och nästa går till påminnelserna", async () => {
    const c = await company("Brand2");
    await c.run((db) => saveInfo(db, { trainingAt: fromIso(addMonths(today, -40)), trainingNote: "Räddningstjänsten" }));
    expect(await c.facts()).toEqual([]);
    await c.run((db) => saveInfo(db, { trainingAt: fromIso(addMonths(today, -10)), trainingNote: "Räddningstjänsten" }));
    expect(await c.facts()).toEqual(["fire.practice"]);
    const due = await withUnit(c.unitId, () => dueItems({ company: c.row }, "sv"));
    expect(due.find((d) => d.key === "fire-training")).toMatchObject({ title: "Brandskyddsutbildning", due: addMonths(today, 26), ownerId: null, source: "Brandskydd" });
    expect(due.find((d) => d.key === "fire-drill")).toBeUndefined();
  });
});

describe("utrymningsövningar", () => {
  it("sparas en rad per gång, en åtgärd hamnar i handlingsplanen, och nästa övning går till påminnelserna", async () => {
    const c = await company("Brand3");
    const first = await c.run((db) => saveDrill(db, c.by, c.drill({ heldAt: addMonths(today, -14), minutes: "3", seconds: "10", checks: ["larm", "rakna", "påhittad"], improve: "Dörren till lagret stod öppen.", actionTitle: "Sätt upp en skylt på lagerdörren" })));
    const saved = await withUnit(c.unitId, () => prisma.fireDrill.findFirstOrThrow({ where: { id: first.id } }));
    expect(saved).toMatchObject({ people: 8, seconds: 190, checks: ["larm", "rakna"], improve: "Dörren till lagret stod öppen.", doneById: c.by.id, doneByName: "Anna" });
    // Inget datum valt: nästa övning ett år efter den här, alltså för två månader sedan.
    expect(saved.nextAt.toISOString().slice(0, 10)).toBe(addMonths(today, -2));
    const actions = await withUnit(c.unitId, () => prisma.action.findMany({ where: { source: SOURCE } }));
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ title: "Sätt upp en skylt på lagerdörren", why: "Dörren till lagret stod öppen.", sourceKey: drillSourceKey(first.id), responsibleId: c.by.id, priority: 2 });
    expect(await c.facts()).toEqual(["fire.practice"]);
    let due = await withUnit(c.unitId, () => dueItems({ company: c.row }, "sv"));
    expect(due.find((d) => d.key === "fire-drill")).toMatchObject({ title: "Utrymningsövning", due: addMonths(today, -2), ownerId: null });

    // En ny övning utan åtgärd: det är den senaste övningens datum som gäller.
    await c.run((db) => saveDrill(db, c.by, c.drill({ heldAt: today, nextAt: addMonths(today, 6) })));
    expect(await withUnit(c.unitId, () => prisma.action.count({ where: { source: SOURCE } }))).toBe(1);
    due = await withUnit(c.unitId, () => dueItems({ company: c.row }, "sv"));
    expect(due.filter((d) => d.key === "fire-drill")).toEqual([expect.objectContaining({ due: addMonths(today, 6) })]);
    expect(await withUnit(c.unitId, () => prisma.fireDrill.count())).toBe(2);
  });

  it("en övning som är äldre än tre år räknas inte längre i guiden", async () => {
    const c = await company("Brand4");
    await c.run((db) => saveDrill(db, c.by, c.drill({ heldAt: addMonths(today, -37) })));
    expect(await c.facts()).toEqual([]);
  });
});

describe("spärren och avvikelserna", () => {
  it("brandskyddet hålls isär mellan enheter", async () => {
    const a = await company("Brand5");
    const b = await company("Brand5b");
    await a.run((db) => saveInfo(db, { owner: "own", ownerNote: "", landlord: "", leadName: "Anna" }));
    await a.run((db) => saveDrill(db, a.by, a.drill({ heldAt: today })));
    expect(await withUnit(b.unitId, async () => [await prisma.fireInfo.count(), await prisma.fireDrill.count()])).toEqual([0, 0]);
    expect(await b.facts()).toEqual([]);
    await b.run((db) => saveInfo(db, { owner: "landlord", ownerNote: "", landlord: "", leadName: "" }));
    expect((await withUnit(a.unitId, () => prisma.fireInfo.findFirstOrThrow())).owner).toBe("own");
  });

  it("en avvikelse kan bedömas som allvarlig och markeras som anmäld till Arbetsmiljöverket", async () => {
    const c = await company("Brand6");
    const report = await c.run((db) => createReport(db, { text: "En pall föll från hyllan, nära en person.", place: null, reporterName: "Anna", source: "app", photos: [] }));
    const read = () => withUnit(c.unitId, () => prisma.report.findFirstOrThrow({ where: { id: report.id } }));
    expect(avState(await read())).toBe("unassessed");
    await c.run((db) => db.report.updateMany({ where: { id: report.id, kind: { not: "complaint" } }, data: { serious: true } }));
    expect(avState(await read())).toBe("serious");
    await c.run((db) => db.report.updateMany({ where: { id: report.id, serious: true }, data: { avReportedAt: fromIso(today), avReference: "AV 2026/123" } }));
    const done = await read();
    expect(avState(done)).toBe("reported");
    expect(done.avReportedAt!.toISOString().slice(0, 10)).toBe(today);
    // Bedömningen och anmälan står i ändringsloggen.
    const log = await prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "Report", rowId: report.id, operation: "UPDATE" }, orderBy: { seq: "asc" } });
    expect(log).toHaveLength(2);
    expect(log[0]!.newData).toMatchObject({ serious: true });
    expect(log[1]!.newData).toMatchObject({ avReference: "AV 2026/123" });
  });
});
