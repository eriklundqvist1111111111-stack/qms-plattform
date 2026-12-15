import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { addMonths, todayIso } from "../dates";
import { prisma } from "../db";
import { MESSAGES } from "../i18n";
import { unscoped, withUnit } from "../scope";
import { abuseContent } from "../../modules/abuse/content-for";
import { caseSourceKey, investigateSchema, QR_MAX_PER_10_MIN, SOURCE } from "../../modules/abuse/rules";
import { loadCase, loadCases, loadPlan, openCounts, planStatus, tooManyQrCases } from "../../modules/abuse/store";
import { adoptPlan, createCase, escalateCase, followUpCase, handleCase, notifyPrincipal, removeCase, reopenPlan, saveInvestigation, savePlanPart, type NewCase } from "../../modules/abuse/write";
import { auditWords } from "../../modules/audit-words";
import { DEMO_MODULES } from "../../modules/demo";
import { dueItems, evidenceFor, exportsFor, HOOKS, moduleFacts, placeLinksFor } from "../../modules/hook-registry";
import { newPlaceCode } from "../places";
import { setUpCompany } from "../../packs/setup";

// Kränkande behandling mot databasen: rapporten, vad som ska anmälas och utredas, stegen, åtgärderna i
// handlingsplanen, planen för året, kopplingen till översikten, menyn, Året, guiden, kravlistorna och
// revisionsmappen, ändringsloggen (utan texterna) och spärren mellan enheter. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const today = todayIso();

async function preschool(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Förskolan", name: "Rut", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "preschool" });
  if (!made.ok) throw new Error(made.error);
  const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const by = { id: admin.id, name: admin.name };
  const report = (fields: Partial<NewCase> = {}) => run((db) => createCase(db, { text: "Barn A fick inte vara med i leken.", serious: false, byStaff: false, place: null, by, source: "app", ...fields }));
  const get = async (id: string) => (await withUnit(made.unitId, () => loadCase(id)))!;
  const ctx = (role = "ADMIN") => ({ user: { unitId: made.unitId, id: admin.id, role }, lang: "sv" as const, now: new Date() }) as Parameters<NonNullable<(typeof HOOKS)[string]["todo"]>>[0];
  const evidence = async (key: string, company = row) => (await withUnit(made.unitId, () => evidenceFor(company, { lang: "sv", warnDays: 30, pack: company.pack }))).get(key);
  const actions = () => withUnit(made.unitId, () => prisma.action.findMany({ where: { source: SOURCE }, orderBy: { createdAt: "asc" } }));
  // Sist i ett test: öppna åtgärder bockas av, så att de inte kommer med i andra testers påminnelser.
  const tidy = () => run((db) => db.action.updateMany({ where: { doneAt: null }, data: { doneAt: new Date() } }));
  return { ...made, row, admin, run, by, report, get, ctx, evidence, actions, tidy };
}

describe("en händelse som tas om hand i vardagen", () => {
  it("modulen är med från början i en förskola, men inte i demon, och en vanlig händelse avslutas utan utredning", async () => {
    const c = await preschool("Krank1");
    expect(c.row.modules).toContain("abuse");
    expect(DEMO_MODULES).not.toContain("abuse");
    expect(await c.evidence("abuse.handling")).toMatchObject({ status: "review", text: "Inga händelser är rapporterade det senaste året." });

    const made = await c.report();
    expect(made).toMatchObject({ number: 1, must: false });
    expect(await c.get(made.id)).toMatchObject({ stage: "handle", due: null, late: false, reporter: "Rut", source: "app", serious: false, byStaff: false });
    // Den kan inte anmälas till huvudmannen eller utredas: det gäller bara det som är allvarligt, upprepat eller rör personalen.
    expect(await c.run((db) => notifyPrincipal(db, made.id, today))).toBe("gone");
    expect(await c.run((db) => handleCase(db, c.by, made.id, "Pratade med barnen på samlingen."))).toBe("ok");
    expect(await c.get(made.id)).toMatchObject({ stage: "closed", handled: "Pratade med barnen på samlingen.", closer: "Rut" });
    expect(await c.run((db) => handleCase(db, c.by, made.id, "En gång till."))).toBe("gone");
    expect(await withUnit(c.unitId, () => openCounts())).toEqual({ n: 0, late: 0 });
    expect(await c.evidence("abuse.handling")).toMatchObject({ status: "ok", text: "Ärenden om kränkande behandling det senaste året: 1. Öppna: 0. Inget är försenat." });
  });
});

describe("det som ska anmälas och utredas", () => {
  it("går i steg: huvudmannen, utredning med åtgärder till handlingsplanen, uppföljning och avslut", async () => {
    const c = await preschool("Krank2");
    const made = await c.report({ text: "Barn A har flera gånger blivit knuffad av barn B.", serious: true, source: "qr", by: { id: null, name: "Kim" } });
    expect(made.must).toBe(true);
    expect(await c.get(made.id)).toMatchObject({ stage: "principal", reporter: "Kim", source: "qr", late: false });
    // En händelse som ska utredas kan inte avslutas som om den togs om hand i vardagen.
    expect(await c.run((db) => handleCase(db, c.by, made.id, "Pratade med barnen."))).toBe("gone");
    expect(await c.run((db) => followUpCase(db, c.by, made.id, "Det har blivit bra."))).toBe("gone");

    // Den ansvariga ser vad som ska göras. Personalen ser ingenting om ärendena.
    const hooks = HOOKS.abuse!;
    expect(await hooks.todo!(c.ctx())).toMatchObject([{ key: `abuse-${made.id}`, title: "Kränkning, ärende 1: anmäl till huvudmannen", href: `/abuse/${made.id}`, urgent: false }]);
    expect(await hooks.badge!(c.ctx())).toEqual({ count: 1, label: "att ta hand om", hot: false });
    expect(await hooks.todo!(c.ctx("STAFF"))).toEqual([]);
    expect(await hooks.badge!(c.ctx("STAFF"))).toBeNull();

    expect(await c.run((db) => notifyPrincipal(db, made.id, today))).toBe("ok");
    expect(await c.get(made.id)).toMatchObject({ stage: "investigate" });
    const input = investigateSchema.parse({ investigation: "Vi har pratat med barnen och personalen på gården.", found: "yes", measures: "En vuxen är alltid vid gungorna.", actions: "Fler vuxna vid gungorna\nPrata om leken på samlingen" });
    expect(await c.run((db) => saveInvestigation(db, made.id, input, "sv"))).toBe("ok");
    const found = await c.get(made.id);
    expect(found).toMatchObject({ stage: "followup", found: "yes", measures: "En vuxen är alltid vid gungorna." });
    expect(found.actions.map((a) => a.title)).toEqual(["Fler vuxna vid gungorna", "Prata om leken på samlingen"]);
    expect((await c.actions()).map((a) => [a.title, a.why, a.sourceKey])).toEqual([
      ["Fler vuxna vid gungorna", "Från utredningen av ärende 1 om kränkande behandling.", caseSourceKey(made.id)],
      ["Prata om leken på samlingen", "Från utredningen av ärende 1 om kränkande behandling.", caseSourceKey(made.id)],
    ]);
    expect(await hooks.todo!(c.ctx())).toMatchObject([{ title: "Kränkning, ärende 1: följ upp" }]);

    expect(await c.run((db) => followUpCase(db, c.by, made.id, "Det har blivit lugnare vid gungorna."))).toBe("ok");
    expect(await c.get(made.id)).toMatchObject({ stage: "closed", followUp: "Det har blivit lugnare vid gungorna." });
    expect(await hooks.todo!(c.ctx())).toEqual([]);
    expect(await hooks.badge!(c.ctx())).toBeNull();

    // Ändringsloggen säger vad som gjordes, men aldrig vad som stod i ärendet.
    const words = auditWords(MESSAGES.sv, "sv", c.row.pack);
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "AbuseCase" }, orderBy: { seq: "asc" } }));
    const texts = log.map((e) => describeEntry(e, words));
    expect(texts.map((t) => t.title)).toEqual([
      "Rapporterade kränkande behandling, ärende 1", "Anmälde ärende 1 om kränkande behandling till huvudmannen", "Utredde ärende 1 om kränkande behandling", "Avslutade ärende 1 om kränkande behandling",
    ]);
    const shown = JSON.stringify(texts);
    for (const secret of ["knuffad", "gungorna", "lugnare", "Kim"]) expect(shown, secret).not.toContain(secret);
    expect(texts[2]!.changes.map((x) => x.field)).toEqual(["Kränkning konstaterad", "Utredd"]);
    await c.tidy();
  });

  it("rektorn kan bedöma att en händelse ska utredas, tiderna räknas därifrån, och ett försenat ärende brådskar", async () => {
    const c = await preschool("Krank3");
    const old = new Date(Date.now() - 20 * 86_400_000);
    const made = await c.report({ now: old });
    expect(await c.get(made.id)).toMatchObject({ stage: "handle", late: false });
    await c.run((db) => escalateCase(db, made.id));
    const escalated = await c.get(made.id);
    expect(escalated).toMatchObject({ stage: "principal", serious: true, late: false });
    expect(escalated.dueFrom.getTime()).toBeGreaterThan(old.getTime() + 19 * 86_400_000);

    // Någon i personalen är inblandad: rektorn ska alltid få veta. Det här ärendet har legat för länge.
    const staff = await c.report({ text: "En vuxen skrek åt barn C.", byStaff: true, now: old });
    expect(await c.get(staff.id)).toMatchObject({ stage: "principal", late: true, number: 2 });
    const hooks = HOOKS.abuse!;
    expect(await hooks.todo!(c.ctx())).toMatchObject([{ key: "abuse-cases", title: "Kränkningar att ta hand om: 2", text: "Ärende 1, 2.", href: "/abuse", urgent: true }]);
    expect(await hooks.badge!(c.ctx())).toEqual({ count: 2, label: "att ta hand om", hot: true });
    expect(await c.evidence("abuse.handling")).toMatchObject({ status: "missing", text: "Ärenden om kränkande behandling det senaste året: 2. Öppna: 2. Försenade: 1." });

    // Utredningen sparas om: de öppna åtgärderna byts ut, och den som är klar ligger kvar.
    await c.run((db) => notifyPrincipal(db, staff.id, today));
    const save = (actions: string) => c.run((db) => saveInvestigation(db, staff.id, investigateSchema.parse({ investigation: "Pratat med personalen.", found: "yes", measures: "Samtal med den vuxna.", actions }), "sv"));
    await save("Samtal om bemötande\nTa upp på personalmötet");
    const [first] = await c.actions();
    await c.run((db) => db.action.update({ where: { id: first!.id }, data: { doneAt: new Date() } }));
    await save("Handledning för personalen");
    expect((await c.actions()).map((a) => [a.title, !!a.doneAt])).toEqual([["Samtal om bemötande", true], ["Handledning för personalen", false]]);

    // Ett ärende som lagts in fel tas bort, med sina öppna åtgärder. Numret används aldrig igen.
    await c.run((db) => removeCase(db, staff.id));
    expect(await withUnit(c.unitId, () => loadCase(staff.id))).toBeNull();
    expect((await c.actions()).map((a) => a.title)).toEqual(["Samtal om bemötande"]);
    expect((await c.report()).number).toBe(3);
    await c.run((db) => db.abuseCase.updateMany({ where: { closedAt: null }, data: { closedAt: new Date() } }));
    await c.tidy();
  });
});

describe("via platsens QR-kod", () => {
  it("samma rapport ur mobilens kö sparas bara en gång, platsen visar länken, och sidan har ett skydd", async () => {
    const c = await preschool("Krank4");
    const place = await c.run((db) => db.place.create({ data: { name: "Gården", code: newPlaceCode() } }));
    const links = async (row = c.row) => (await placeLinksFor({ id: place.id, code: place.code, unitId: c.unitId, company: row }, "sv")).map((l) => [l.key, l.label]);
    expect(await links()).toContainEqual(["abuse", "Ett barn har blivit kränkt"]);
    expect((await links({ ...c.row, modules: c.row.modules.filter((k) => k !== "abuse") })).map((l) => l[0])).not.toContain("abuse");

    const then = new Date(Date.now() - 3 * 3_600_000);
    const extra = { source: "qr" as const, by: { id: null, name: "Kim" }, place: { id: place.id, name: place.name }, clientId: "3f2b8c1e-aaaa-bbbb-cccc-1234567890ab", now: then, serious: true };
    const first = await c.report(extra);
    expect(await c.report(extra)).toEqual(first);
    expect(await withUnit(c.unitId, () => loadCases())).toHaveLength(1);
    expect(await c.get(first.id)).toMatchObject({ placeName: "Gården", reporter: "Kim" });
    expect((await c.get(first.id)).createdAt.getTime()).toBe(then.getTime());

    expect(await withUnit(c.unitId, () => tooManyQrCases())).toBe(false);
    await c.run(async (db) => {
      await db.abuseCase.createMany({ data: Array.from({ length: QR_MAX_PER_10_MIN }, (_, i) => ({ number: 100 + i, text: "Skräp", source: "qr", closedAt: new Date() })) });
    });
    expect(await withUnit(c.unitId, () => tooManyQrCases())).toBe(true);
    expect(await withUnit(c.unitId, () => tooManyQrCases(new Date(Date.now() + 11 * 60_000)))).toBe(false);
    await c.run((db) => db.abuseCase.updateMany({ where: { closedAt: null }, data: { closedAt: new Date() } }));
  });
});

describe("planen mot kränkande behandling", () => {
  it("fastställs när alla delar är klara, görs om varje år, och guiden, Året och kravlistan ser den", async () => {
    const c = await preschool("Krank5");
    const parts = abuseContent(c.row.pack).plan;
    const hooks = HOOKS.abuse!;
    expect(await c.evidence("abuse.plan")).toMatchObject({ status: "missing", text: "Planen mot kränkande behandling är inte fastställd.", href: "/abuse/plan" });
    expect(await withUnit(c.unitId, () => moduleFacts(c.row))).not.toContain("abuse.plan");
    expect(await hooks.scheduled!(c.ctx())).toBeNull();
    expect(await c.run((db) => adoptPlan(db, c.by, parts))).toBe("parts");

    expect(await c.run((db) => savePlanPart(db, parts, { key: "finns-inte", text: "Text", done: true }))).toBe("unknown");
    for (const p of parts) expect(await c.run((db) => savePlanPart(db, parts, { key: p.key, text: `Vår text om ${p.key}.`, done: true }))).toBe("ok");
    // Samma text och läge en gång till sparas inte om.
    const logged = () => unscoped(() => prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "AbusePlan" } }));
    const before = await logged();
    await c.run((db) => savePlanPart(db, parts, { key: "forra", text: "Vår text om forra.", done: true }));
    expect(await logged()).toBe(before);

    expect(await c.run((db) => adoptPlan(db, c.by, parts))).toBe("ok");
    expect(await withUnit(c.unitId, () => planStatus(30))).toMatchObject({ kind: "planned", adoptedAt: today, nextAt: addMonths(today, 12) });
    expect(await c.run((db) => savePlanPart(db, parts, { key: "forra", text: "Ändrad", done: true }))).toBe("locked");
    expect(await c.evidence("abuse.plan")).toMatchObject({ status: "ok" });
    expect(await withUnit(c.unitId, () => moduleFacts(c.row))).toContain("abuse.plan");
    expect(await hooks.scheduled!(c.ctx())).toEqual({ title: "Kränkande behandling", items: [{ key: "abuse-plan", name: "Nästa års plan mot kränkande behandling", detail: "Varje år", owner: null, nextAt: addMonths(today, 12), href: "/abuse/plan" }] });
    expect((await withUnit(c.unitId, () => dueItems({ company: c.row }, "sv"))).filter((d) => d.key === "abuse-plan")).toEqual([{ key: "abuse-plan", ownerId: null, title: "Nästa års plan mot kränkande behandling", due: addMonths(today, 12), source: "Kränkande behandling" }]);

    // Mer än ett år sedan: översikten säger det, och guiden ser inte längre planen som klar.
    await c.run((db) => db.abusePlan.updateMany({ data: { adoptedAt: new Date(Date.now() - 400 * 86_400_000) } }));
    expect(await hooks.todo!(c.ctx("STAFF"))).toMatchObject([{ key: "abuse-plan", title: "Gör årets plan mot kränkande behandling", href: "/abuse/plan", urgent: false }]);
    expect(await c.evidence("abuse.plan")).toMatchObject({ status: "review" });
    expect(await withUnit(c.unitId, () => moduleFacts(c.row))).not.toContain("abuse.plan");
    // Planen öppnas för nästa år: texterna står kvar, men varje del ska gås igenom på nytt.
    await c.run((db) => reopenPlan(db));
    const plan = (await withUnit(c.unitId, () => loadPlan()))!;
    expect([plan.adoptedAt, plan.doneParts, (plan.content as Record<string, string>).forra]).toEqual([null, [], "Vår text om forra."]);
    expect(await c.run((db) => adoptPlan(db, c.by, parts))).toBe("parts");

    const words = auditWords(MESSAGES.sv, "sv", c.row.pack);
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "AbusePlan" }, orderBy: { seq: "asc" } }));
    const titles = log.map((e) => describeEntry(e, words).title);
    expect(titles.filter((t) => t !== "Ändrade planen mot kränkande behandling")).toEqual(["Fastställde planen mot kränkande behandling", "Öppnade planen mot kränkande behandling för ändring"]);
    expect(JSON.stringify(log.map((e) => describeEntry(e, words)))).not.toContain("Vår text om");
  });
});

describe("revisionsmappen och spärren", () => {
  it("ärendena som datum och lägen utan texter, planen som den är, och en annan enhet ser ingenting", async () => {
    const c = await preschool("Krank6");
    const other = await preschool("Krank7");
    const simple = await c.report({ text: "Barn A blev retad för sin mössa." });
    await c.run((db) => handleCase(db, c.by, simple.id, "Pratade med barnen."));
    const serious = await c.report({ text: "Barn B har blivit utfryst i flera veckor.", serious: true });
    await c.run((db) => notifyPrincipal(db, serious.id, today));
    const files = await withUnit(c.unitId, () => exportsFor(c.row, { lang: "sv", from: addMonths(today, -1), to: today, warnDays: 30, pack: c.row.pack }));
    const file = (name: string) => files.find((f) => f.name === name)!;
    expect(file("Kränkande behandling").rows.map((r) => [r[0], r[2], r[3], r[6], r[8]])).toEqual([[1, "Nej", "Nej", null, "Avslutat"], [2, "Ja", "Nej", null, "Utred"]]);
    expect(JSON.stringify(file("Kränkande behandling").rows)).not.toMatch(/mössa|utfryst|Pratade/);
    expect(file("Plan mot kränkande behandling").rows.map((r) => [r[0], r[2]])).toEqual([["Så blev förra året", "Nej"], ["Vad har vi sett?", "Nej"], ["Mål och åtgärder för året", "Nej"], ["Så gör vi när något händer", "Nej"], ["Barnen och vårdnadshavarna", "Nej"]]);
    for (const f of [file("Kränkande behandling"), file("Plan mot kränkande behandling")]) for (const r of f.rows) expect(r.length, f.name).toBe(f.columns.length);
    // Är modulen avstängd finns varken filerna eller underlaget.
    const off = { ...c.row, modules: c.row.modules.filter((k) => k !== "abuse") };
    expect((await withUnit(c.unitId, () => exportsFor(off, { lang: "sv", from: today, to: today, warnDays: 30, pack: off.pack }))).some((f) => f.name === "Kränkande behandling")).toBe(false);
    expect(await c.evidence("abuse.plan", off)).toBeUndefined();

    // Spärren: den andra enheten ser varken ärendena eller planen, och kan inte ändra något. Den har sitt eget nummer 1.
    expect(await withUnit(other.unitId, () => loadCases({ all: true }))).toEqual([]);
    expect(await withUnit(other.unitId, () => loadCase(serious.id))).toBeNull();
    expect(await other.run((db) => notifyPrincipal(db, serious.id, today))).toBe("gone");
    await other.run((db) => removeCase(db, serious.id));
    expect(await c.get(serious.id)).toMatchObject({ stage: "investigate" });
    expect((await other.report()).number).toBe(1);
    for (const x of [c, other]) await x.run((db) => db.abuseCase.updateMany({ where: { closedAt: null }, data: { closedAt: new Date() } }));
  });
});
