import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { addMonths, fromIso, todayIso } from "../dates";
import { prisma } from "../db";
import { resetDemo } from "../demo";
import { readFirstSheet, writeSheet } from "../excel";
import { unscoped, withUnit } from "../scope";
import { requirements } from "../../modules/compliance/content";
import { complianceContent, findList } from "../../modules/compliance/content-for";
import { activeLists, judgeSchema, SOURCE } from "../../modules/compliance/rules";
import { chosenLists, loadLists } from "../../modules/compliance/store";
import { addToPlan, removeJudgement, saveJudgement, saveLists } from "../../modules/compliance/write";
import { seedModuleDemos } from "../../modules/demo";
import { evidenceFor, exportsFor } from "../../modules/hook-registry";
import { MODULES } from "../../modules/registry";
import { saveInfo } from "../../modules/fire/write";
import { createReport } from "../../modules/reports/report-write";
import { setUpCompany } from "../../packs/setup";

// Kravlistorna mot databasen: underlaget från modulerna, företagets egna bedömningar, åtgärden för en brist
// och spärren mellan enheter. Körs med `npm run test:db`. Företagen är riktiga och blir kvar i testdatabasen.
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
  const by = { id: admin.id, name: admin.name, lang: "sv" as const };
  const lists = complianceContent(row.pack).lists;
  const evidence = (modules = row.modules) => withUnit(made.unitId, () => evidenceFor({ ...row, modules }, { lang: "sv", warnDays: 30, pack: row.pack }));
  const load = async (modules = row.modules) => (await withUnit(made.unitId, async () => loadLists(lists, await evidenceFor({ ...row, modules }, { lang: "sv", warnDays: 30, pack: row.pack }))))[0]!;
  const row1 = async (key: string, modules?: string[]) => (await load(modules)).rows.find((r) => r.req.key === key)!;
  const judge = (reqKey: string, fields: Record<string, string>, now?: Date) => run((db) => saveJudgement(db, by, "sam", reqKey, judgeSchema.parse(fields), now));
  return { ...made, row, admin, by, run, lists, evidence, load, req: row1, judge };
}

describe("underlaget från modulerna", () => {
  it("modulen är på från början, och ett nytt företag har brister där inget är gjort", async () => {
    const c = await company("Krav1");
    expect(c.row.modules).toContain("compliance");
    expect(c.lists.map((l) => l.key)).toEqual(["sam", "iso9001"]);
    const e = await c.evidence();
    expect(Object.fromEntries([...e.values()].map((x) => [x.key, x.status]))).toMatchObject({
      "workenv.policy": "missing", "workenv.tasks": "missing", "workenv.review": "missing", "risks.assessment": "missing", "checks.done": "missing",
      "competence.records": "missing", "reports.handling": "review", "compliance.plan": "ok",
    });
    expect(e.get("workenv.policy")).toMatchObject({ module: "workenv", text: "Ingen arbetsmiljöpolicy är fastställd.", href: "/workenv/policy" });
    const list = await c.load();
    expect(list.rows).toHaveLength(12);
    expect((await c.req("sam.policy"))).toMatchObject({ status: "missing", by: "auto", auto: "missing", own: null });
    // Företagshälsovården har inget underlag i appen: inte bedömt förrän företaget gör det själv.
    expect((await c.req("sam.foretagshalsovard"))).toMatchObject({ status: "none", by: "none", evidence: [] });
    expect(list.summary.total).toBe(12);
    expect(list.summary.ok + list.summary.review + list.summary.missing + list.summary.none).toBe(12);
  });

  it("läget följer det som görs i modulerna, och underlag från en avstängd modul finns inte", async () => {
    const c = await company("Krav2");
    await c.run((db) => db.workPolicy.create({ data: { adoptedAt: fromIso(today), adoptedById: c.admin.id } }));
    expect(await c.req("sam.policy")).toMatchObject({ status: "ok", by: "auto" });
    expect((await c.req("sam.policy")).evidence.map((e) => [e.module, e.status, e.text])).toEqual([["workenv", "ok", "Arbetsmiljöpolicyn är fastställd."]]);

    // En ny rapport som ingen har tagit hand om ska ses över, och en allvarlig händelse som inte är anmäld är en brist.
    const report = await c.run((db) => createReport(db, { text: "En pall föll från hyllan.", place: null, reporterName: "Anna", source: "app", photos: [] }));
    expect(await c.req("sam.utredning")).toMatchObject({ status: "review" });
    await c.run((db) => db.report.update({ where: { id: report.id }, data: { status: "ONGOING", serious: true } }));
    expect((await c.req("sam.utredning")).evidence[0]).toMatchObject({ status: "missing", text: "Allvarliga händelser som inte är anmälda till Arbetsmiljöverket: 1." });
    await c.run((db) => db.report.update({ where: { id: report.id }, data: { avReportedAt: fromIso(today) } }));
    expect(await c.req("sam.utredning")).toMatchObject({ status: "ok" });

    // Handlingsplanen: en försenad åtgärd ska ses över.
    expect(await c.req("sam.atgarder")).toMatchObject({ status: "ok" });
    await c.run((db) => db.action.create({ data: { title: "Byt lysrör", dueDate: fromIso(addMonths(today, -1)) } }));
    expect((await c.req("sam.atgarder")).evidence[0]).toMatchObject({ module: "compliance", status: "review", href: "/plan?show=late" });
    // Åtgärden blir klar: testerna delar databas, och påminnelsernas test ska inte hitta något försenat här.
    await c.run((db) => db.action.updateMany({ where: { title: "Byt lysrör" }, data: { doneAt: new Date() } }));
    expect(await c.req("sam.atgarder")).toMatchObject({ status: "ok" });

    // Utan modulen Arbetsmiljö har kravet på policy inget underlag: det är inte bedömt, i stället för en brist.
    const without = c.row.modules.filter((k) => k !== "workenv");
    expect(await c.req("sam.policy", without)).toMatchObject({ status: "none", evidence: [] });
    expect((await c.evidence(without)).has("workenv.policy")).toBe(false);
    // Brandskyddets underlag finns, fast ingen lista frågar efter det än.
    await c.run((db) => saveInfo(db, { rules: "Inga levande ljus." }));
    expect((await c.evidence()).get("fire.rules")).toMatchObject({ status: "ok" });
  });
});

describe("företagets egen bedömning", () => {
  it("gäller före appens underlag, sparas en rad per krav, och ska ses över efter ett år", async () => {
    const c = await company("Krav3");
    await c.judge("sam.policy", { status: "ok", note: "Policyn finns i pärmen Arbetsmiljö." });
    expect(await c.req("sam.policy")).toMatchObject({ status: "ok", by: "own", auto: "missing", own: { status: "ok", note: "Policyn finns i pärmen Arbetsmiljö.", judgedByName: "Anna", judgedAt: today } });
    // Samma bedömning en gång till: ingen ny rad i ändringsloggen.
    await c.judge("sam.policy", { status: "ok", note: "Policyn finns i pärmen Arbetsmiljö." });
    await c.judge("sam.policy", { status: "review", note: "Policyn är från 2019." });
    expect(await withUnit(c.unitId, () => prisma.requirementJudgement.count())).toBe(1);
    expect(await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "RequirementJudgement" } })).toBe(2);
    expect(await c.req("sam.policy")).toMatchObject({ status: "review", by: "own", stale: false });

    await c.judge("sam.foretagshalsovard", { status: "ok" }, fromIso(addMonths(today, -13)));
    expect(await c.req("sam.foretagshalsovard")).toMatchObject({ status: "review", by: "own", stale: true });
    await c.judge("sam.instruktioner", { status: "na", note: "Inga arbeten med allvarliga risker." });
    const list = await c.load();
    expect(list.summary.na).toBe(1);
    expect(list.summary.total).toBe(11);

    // Tas den egna bedömningen bort gäller appens underlag igen.
    await c.run((db) => removeJudgement(db, "sam", "sam.policy"));
    expect(await c.req("sam.policy")).toMatchObject({ status: "missing", by: "auto", own: null });
  });

  it("en brist läggs i handlingsplanen en gång, med var kravet står", async () => {
    const c = await company("Krav4");
    const list = findList(c.row.pack, "sam")!;
    const req = requirements(list).find((r) => r.key === "sam.riskbedomning")!;
    const id = await c.run((db) => addToPlan(db, c.by, list, req, ""));
    expect(await c.run((db) => addToPlan(db, c.by, list, req, "En gång till"))).toBe(id);
    const actions = await withUnit(c.unitId, () => prisma.action.findMany({ where: { source: SOURCE } }));
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ title: "Åtgärda kravet: Riskerna bedöms skriftligt, och det står vilka som är allvarliga. Det görs också inför ändringar i verksamheten.", why: "Från kravlistan Systematiskt arbetsmiljöarbete (11 §).", sourceKey: "sam.riskbedomning", responsibleId: c.admin.id });
    expect(await c.req("sam.riskbedomning")).toMatchObject({ action: { id } });
    // När åtgärden är klar går det att lägga in en ny.
    await c.run((db) => db.action.update({ where: { id }, data: { doneAt: new Date() } }));
    expect((await c.req("sam.riskbedomning")).action).toBeNull();
    expect(await c.run((db) => addToPlan(db, c.by, list, req, "Riskerna i svetsen är inte bedömda."))).not.toBe(id);
    expect((await withUnit(c.unitId, () => prisma.action.findFirstOrThrow({ where: { source: SOURCE, doneAt: null } }))).why).toBe("Riskerna i svetsen är inte bedömda. Från kravlistan Systematiskt arbetsmiljöarbete (11 §).");
  });
});

describe("valet av listor", () => {
  it("ISO 9001 är ett val, och en bortvald lista behåller sina bedömningar", async () => {
    const c = await company("Krav6");
    const all = complianceContent(c.row.pack).lists;
    expect(all.map((l) => [l.key, l.optional ?? false])).toEqual([["sam", false], ["iso9001", true]]);
    const chosen = () => withUnit(c.unitId, chosenLists);
    // Inget val är gjort: bara listan som är med från början.
    expect(await chosen()).toBeNull();
    expect(activeLists(all, await chosen()).map((l) => l.key)).toEqual(["sam"]);
    await c.run((db) => saveLists(db, all, ["iso9001", "sam", "finns-inte"]));
    expect(await chosen()).toEqual(["sam", "iso9001"]);
    // Samma val en gång till: ingen ny rad i ändringsloggen.
    await c.run((db) => saveLists(db, all, ["sam", "iso9001"]));
    expect(await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "ComplianceSettings" } })).toBe(1);

    const iso = all.find((l) => l.key === "iso9001")!;
    const first = requirements(iso)[0]!;
    await c.run((db) => saveJudgement(db, c.by, "iso9001", first.key, judgeSchema.parse({ status: "ok", note: "Beskrivet i verksamhetshandboken." })));
    await c.run((db) => saveLists(db, all, ["sam"]));
    expect(activeLists(all, await chosen()).map((l) => l.key)).toEqual(["sam"]);
    expect(await withUnit(c.unitId, () => prisma.requirementJudgement.count({ where: { listKey: "iso9001" } }))).toBe(1);
    // Väljs listan igen finns bedömningen kvar.
    await c.run((db) => saveLists(db, all, ["sam", "iso9001"]));
    const loaded = await withUnit(c.unitId, async () => loadLists(activeLists(all, await chosenLists()), await evidenceFor(c.row, { lang: "sv", warnDays: 30, pack: c.row.pack })));
    expect(loaded.map((l) => l.list.key)).toEqual(["sam", "iso9001"]);
    expect(loaded[1]!.rows[0]).toMatchObject({ status: "ok", by: "own", own: { note: "Beskrivet i verksamhetshandboken." } });
  });
});

describe("revisionsmappen", () => {
  it("varje påslagen modul lämnar sina filer för perioden, och varje rad har lika många celler som rubriker", async () => {
    await resetDemo({ modules: MODULES.map((x) => x.key), pack: "general", seed: seedModuleDemos });
    const demo = await prisma.company.findFirstOrThrow({ where: { name: "Lindqvist Mekaniska", isDemo: true }, include: { units: true } });
    const unitId = demo.units[0]!.id;
    const ctx = { lang: "sv" as const, from: addMonths(today, -12), to: today, warnDays: 30, pack: demo.pack };
    const files = await withUnit(unitId, () => exportsFor(demo, ctx));
    expect(files.map((f) => `${f.module}: ${f.name}`)).toEqual([
      "reports: Avvikelser", "checks: Kontroller", "risks: Risker", "risks: Riskgenomgångar", "workenv: Arbetsmiljö", "fire: Brandskydd",
      "competence: Kompetens", "competence: Introduktion", "suppliers: Leverantörer", "suppliers: Leverantörernas intyg och avtal", "suppliers: Leverantörsbedömningar",
      "equipment: Utrustning", "equipment: Utrustning, gjort under perioden", "compliance: Handlingsplan", "documents: Dokument", "year: Året", "year: Året, gjort under perioden",
    ]);
    for (const f of files) {
      expect(f.columns.length, f.name).toBeGreaterThan(2);
      for (const row of f.rows) expect(row.length, f.name).toBe(f.columns.length);
      // Filen går att skriva och läsa tillbaka som Excel, med rubrikerna överst.
      const cells = await readFirstSheet(writeSheet(f.name, f.columns, f.rows));
      expect(cells[0], f.name).toEqual(f.columns.map((c) => c.title));
      expect(cells.length, f.name).toBe(f.rows.length + 1);
    }
    const file = (name: string) => files.find((f) => f.name === name)!;
    // Demons sex ärenden, med leverantören och maskinen som två av dem gäller.
    expect(file("Avvikelser").rows).toHaveLength(6);
    expect(file("Avvikelser").rows.map((r) => r[12]).filter(Boolean).sort()).toEqual(["Bandsåg (V-03)", "Stålgrossisten Norr AB"]);
    expect(file("Handlingsplan").rows).toHaveLength(8);
    expect(file("Leverantörer").rows.map((r) => r[0])).toEqual(["Stålgrossisten Norr AB", "Städservice Nord", "Verktygsbolaget", "Ytbehandling i Umeå AB"]);
    expect(file("Utrustning").rows).toHaveLength(6);
    expect(file("Kompetens").rows.some((r) => r[0] === "Elin Vik" && r[5] === "Saknas")).toBe(true);

    // Händelser utanför perioden är inte med, men registren är det.
    const old = await withUnit(unitId, () => exportsFor(demo, { ...ctx, from: addMonths(today, -60), to: addMonths(today, -48) }));
    const oldFile = (name: string) => old.find((f) => f.name === name)!;
    expect(oldFile("Avvikelser").rows).toEqual([]);
    expect(oldFile("Kontroller").rows).toEqual([]);
    expect(oldFile("Leverantörsbedömningar").rows).toEqual([]);
    expect(oldFile("Dokument").rows.length).toBe(file("Dokument").rows.length);
    // En avstängd modul lämnar inga filer.
    const some = await withUnit(unitId, () => exportsFor({ ...demo, modules: ["reports", "documents"] }, ctx));
    expect(some.map((f) => f.name)).toEqual(["Avvikelser", "Dokument"]);
  });
});

describe("spärren", () => {
  it("bedömningarna hålls isär mellan enheter", async () => {
    const a = await company("Krav5");
    const b = await company("Krav5b");
    await a.judge("sam.policy", { status: "ok", note: "Finns i pärmen." });
    expect(await withUnit(b.unitId, () => prisma.requirementJudgement.count())).toBe(0);
    expect(await b.req("sam.policy")).toMatchObject({ status: "missing", own: null });
    await b.judge("sam.policy", { status: "na", note: "Vi är ett enmansföretag." });
    await b.run((db) => removeJudgement(db, "sam", "sam.policy"));
    expect(await a.req("sam.policy")).toMatchObject({ status: "ok", own: { note: "Finns i pärmen." } });
  });
});
