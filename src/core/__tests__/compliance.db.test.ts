import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { auditPages } from "../audit-store";
import { addMonths, fromIso, todayIso } from "../dates";
import { prisma } from "../db";
import { resetDemo } from "../demo";
import { readFirstSheet, writeSheet } from "../excel";
import { MESSAGES } from "../i18n";
import { unscoped, withUnit } from "../scope";
import { requirements } from "../../modules/compliance/content";
import { complianceContent, findList } from "../../modules/compliance/content-for";
import { activeLists, judgeSchema, SOURCE } from "../../modules/compliance/rules";
import { chosenLists, decisionsOf, lastReviewDay, loadLists, loadReview, loadReviews } from "../../modules/compliance/store";
import { addToPlan, removeJudgement, saveJudgement, saveLists, saveManagementReview } from "../../modules/compliance/write";
import { auditWords } from "../../modules/audit-words";
import { logFiles } from "../../modules/compliance/folder";
import { messages } from "../../modules/compliance/messages";
import { seedModuleDemos } from "../../modules/demo";
import { dueItems, evidenceFor, exportsFor, moduleFacts } from "../../modules/hook-registry";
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
      "reports: Avvikelser", "abuse: Kränkande behandling", "abuse: Plan mot kränkande behandling", "excursions: Utflykter", "excursions: Utflyktsmål", "checks: Kontroller", "logs: Loggar", "logs: Mätvärden under perioden", "deliveries: Leveranser under perioden", "allergens: Allergener", "risks: Risker", "risks: Riskgenomgångar", "workenv: Arbetsmiljö", "fire: Brandskydd", "crisis: Krisplan", "crisis: Krisplanens telefonlista",
      "competence: Kompetens", "competence: Introduktion", "suppliers: Leverantörer", "suppliers: Leverantörernas intyg och avtal", "suppliers: Leverantörsbedömningar",
      "equipment: Utrustning", "equipment: Utrustning, gjort under perioden", "changes: Ändringar", "compliance: Handlingsplan", "compliance: Ledningens genomgång", "documents: Kvittenser", "documents: Dokument", "year: Året", "year: Året, gjort under perioden",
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
    // Demons genomgång: en rad för varje punkt på dagordningen och en för slutsatsen.
    expect(file("Ledningens genomgång").rows).toHaveLength(16);
    expect(file("Ledningens genomgång").rows.at(-1)!.slice(2, 5)).toEqual(["Slutsats", null, "Arbetssättet fungerar, och resurserna räcker med en ny montör till hösten."]);
    expect(oldFile("Ledningens genomgång").rows).toEqual([]);
    // En avstängd modul lämnar inga filer.
    const some = await withUnit(unitId, () => exportsFor({ ...demo, modules: ["reports", "documents"] }, ctx));
    expect(some.map((f) => f.name)).toEqual(["Avvikelser", "Kvittenser", "Dokument"]);
  });
});

describe("ändringsloggen i revisionsmappen", () => {
  it("hämtas en bit i taget och delas i flera filer, utan att någon rad saknas eller kommer två gånger", async () => {
    const c = await company("Logg1");
    const other = await company("Logg2");
    // Några ändringar till, så att loggen blir längre än en bit.
    for (let i = 1; i <= 7; i++) await c.run((db) => db.action.create({ data: { title: `Åtgärd ${i}`, source: "manual" } }));
    const who = { companyId: c.companyId, unitId: c.unitId };
    const range = { gte: new Date(Date.now() - 86_400_000), lt: new Date(Date.now() + 86_400_000) };
    const words = auditWords(MESSAGES.sv, "sv", c.row.pack);
    const all = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId }, orderBy: { seq: "asc" } }));
    expect(all.length).toBeGreaterThan(10);

    const pages: number[][] = [];
    for await (const page of auditPages(who, range, words, 4)) pages.push(page.map((r) => r.seq));
    // Varje bit är full utom den sista, och tillsammans är de hela loggen i ordning.
    expect(pages.slice(0, -1).every((p) => p.length === 4)).toBe(true);
    expect(pages.at(-1)!.length).toBeGreaterThan(0);
    expect(pages.flat()).toEqual(all.map((r) => r.seq));
    // Går antalet jämnt upp blir det ingen tom bit sist.
    const even: number[] = [];
    for await (const page of auditPages(who, range, words, all.length)) even.push(page.length);
    expect(even).toEqual([all.length]);

    // Som filer: numrerade, med de äldsta raderna först. En kort logg är en fil utan nummer.
    const split = await logFiles(auditPages(who, range, words, 4), messages.sv, 100);
    expect(split.more).toBe(false);
    expect(split.files.map((f) => f.name)).toEqual(pages.map((_, i) => `Ändringslogg ${i + 1}`));
    expect(split.files.flatMap((f) => f.rows.map((r) => r[0]))).toEqual(all.map((r) => r.seq));
    expect(split.files.at(-1)!.rows.at(-1)![3]).toBe('Lade till åtgärden "Åtgärd 7"');
    const whole = await logFiles(auditPages(who, range, words), messages.sv, 100);
    expect(whole.files.map((f) => [f.name, f.rows.length])).toEqual([["Ändringslogg", all.length]]);

    // Perioden och spärren gäller: en annan period är tom, och det andra företagets rader är inte med.
    const old = { gte: new Date("2020-01-01"), lt: new Date("2020-02-01") };
    expect(await logFiles(auditPages(who, old, words, 4), messages.sv, 100)).toEqual({ files: [{ name: "Ändringslogg", rows: [] }], more: false });
    const theirs = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: other.companyId }, select: { id: true } }));
    const ours: string[] = [];
    for await (const page of auditPages(who, range, words, 4)) ours.push(...page.map((r) => r.id));
    expect(theirs.length).toBeGreaterThan(0);
    expect(ours.some((id) => theirs.some((t) => t.id === id))).toBe(false);
  });
});

describe("ledningens genomgång", () => {
  const input = (heldAt: string) => ({
    heldAt, attendees: "Anna och Johan", conclusion: "Arbetssättet fungerar.",
    points: [
      { key: "forra", title: "Sedan förra genomgången", figures: ["Handlingsplanen: Öppna åtgärder: 0. Ingen är försenad."], note: "Första genomgången.", decisions: [] },
      { key: "mal", title: "Målen", figures: [], note: "", decisions: ["Sätt ett mål för reklamationer", "Mät leveranser i tid"] },
    ],
  });

  it("sparas som ett protokoll, besluten blir åtgärder, och underlaget, guiden och påminnelserna följer med", async () => {
    const c = await company("Genomgang1");
    const facts = () => withUnit(c.unitId, () => moduleFacts(c.row));
    const due = () => withUnit(c.unitId, () => dueItems({ company: c.row }, "sv"));
    // Innan den första: en brist i underlaget, ingen uppgift till guiden och inget att påminna om.
    expect((await c.evidence()).get("compliance.review")).toMatchObject({ module: "compliance", status: "missing", text: "Ingen ledningens genomgång är gjord.", href: "/compliance/review" });
    expect(await facts()).not.toContain("compliance.reviewed");
    expect((await due()).some((d) => d.key === "compliance-review")).toBe(false);

    const held = addMonths(today, -1);
    const { id } = await c.run((db) => saveManagementReview(db, c.by, input(held)));
    const review = (await withUnit(c.unitId, () => loadReview(id)))!;
    expect(review).toMatchObject({ heldAt: held, attendees: "Anna och Johan", conclusion: "Arbetssättet fungerar.", doneByName: c.admin.name });
    expect(review.points.map((p) => [p.key, p.title, p.note, p.decisions.length])).toEqual([["forra", "Sedan förra genomgången", "Första genomgången.", 0], ["mal", "Målen", "", 2]]);
    expect(review.points[0]!.figures).toEqual(["Handlingsplanen: Öppna åtgärder: 0. Ingen är försenad."]);
    expect(await withUnit(c.unitId, () => lastReviewDay())).toBe(held);

    // Varje beslut är en åtgärd i handlingsplanen, med den som skrev protokollet som ansvarig.
    const actions = await withUnit(c.unitId, () => prisma.action.findMany({ where: { source: SOURCE, sourceKey: { startsWith: "review:" } }, orderBy: { sourceKey: "asc" } }));
    expect(actions.map((a) => [a.title, a.sourceKey, a.responsibleId, a.why])).toEqual([
      ["Sätt ett mål för reklamationer", `review:${held}:mal:1`, c.admin.id, `Beslut vid ledningens genomgång ${held}, under punkten Målen.`],
      ["Mät leveranser i tid", `review:${held}:mal:2`, c.admin.id, `Beslut vid ledningens genomgång ${held}, under punkten Målen.`],
    ]);
    expect(review.points[1]!.decisions.map((d) => d.actionId)).toEqual(actions.map((a) => a.id));
    // Besluten stör inte kravlistornas egna åtgärder.
    expect((await c.req("sam.policy")).action).toBeNull();

    // Läget för besluten följer handlingsplanen: pågår, försenat och klart.
    const states = async () => (await withUnit(c.unitId, () => decisionsOf(review))).map((d) => d.state);
    expect(await states()).toEqual(["open", "open"]);
    await c.run((db) => db.action.update({ where: { id: actions[0]!.id }, data: { dueDate: fromIso(addMonths(today, -1)) } }));
    expect(await states()).toEqual(["late", "open"]);
    await c.run((db) => db.action.update({ where: { id: actions[0]!.id }, data: { doneAt: new Date(), doneById: c.admin.id } }));
    await c.run((db) => db.action.update({ where: { id: actions[1]!.id }, data: { doneAt: new Date(), doneById: c.admin.id } }));
    expect(await states()).toEqual(["done", "done"]);

    // Nu är kravet i ISO-listan i ordning, guiden ser det, och nästa genomgång är med i påminnelserna.
    const e = (await c.evidence()).get("compliance.review")!;
    expect(e.status).toBe("ok");
    expect(e.text).toMatch(/^Ledningens genomgång gjordes .+\. Nästa senast .+\.$/);
    const iso = (await withUnit(c.unitId, async () => loadLists(c.lists, await evidenceFor(c.row, { lang: "sv", warnDays: 30, pack: c.row.pack })))).find((l) => l.list.key === "iso9001")!;
    expect(iso.rows.find((r) => r.req.key === "iso9001.genomgang")).toMatchObject({ status: "ok", by: "auto" });
    expect(await facts()).toContain("compliance.reviewed");
    expect((await due()).find((d) => d.key === "compliance-review")).toMatchObject({ title: "Ledningens genomgång", due: addMonths(held, 12), ownerId: null });

    // Revisionsmappen: en rad för varje punkt och en för slutsatsen. Ändringsloggen säger vad som gjordes.
    const files = await withUnit(c.unitId, () => exportsFor(c.row, { lang: "sv", from: addMonths(today, -2), to: today, warnDays: 30, pack: c.row.pack }));
    const rows = files.find((f) => f.name === "Ledningens genomgång")!.rows;
    expect(rows.map((r) => [r[2], r[4], r[5]])).toEqual([["Sedan förra genomgången", "Första genomgången.", null], ["Målen", null, "Sätt ett mål för reklamationer; Mät leveranser i tid"], ["Slutsats", "Arbetssättet fungerar.", null]]);
    const logged = await unscoped(() => prisma.auditLog.findFirstOrThrow({ where: { companyId: c.companyId, tableName: "ManagementReview" } }));
    expect(logged.operation).toBe("INSERT");
  });

  it("en genomgång som är mer än ett år gammal ska ses över, och en annan enhet ser den inte", async () => {
    const c = await company("Genomgang2");
    const other = await company("Genomgang3");
    const { id } = await c.run((db) => saveManagementReview(db, c.by, input(addMonths(today, -13))));
    expect((await c.evidence()).get("compliance.review")).toMatchObject({ status: "review" });
    expect((await c.evidence()).get("compliance.review")!.text).toContain("Det är mer än ett år sedan.");
    expect(await withUnit(c.unitId, () => moduleFacts(c.row))).not.toContain("compliance.reviewed");
    expect(await withUnit(c.unitId, () => loadReviews())).toHaveLength(1);
    // Spärren: den andra enheten ser varken protokollet eller underlaget.
    expect(await withUnit(other.unitId, () => loadReview(id))).toBeNull();
    expect(await withUnit(other.unitId, () => loadReviews())).toEqual([]);
    expect((await other.evidence()).get("compliance.review")).toMatchObject({ status: "missing" });
    // Är modulen avstängd finns inget underlag om genomgången.
    expect((await c.evidence(c.row.modules.filter((m) => m !== "compliance"))).has("compliance.review")).toBe(false);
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
