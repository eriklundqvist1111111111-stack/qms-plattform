import { describe, expect, it } from "vitest";
import { addPerson } from "../accounts";
import { audited, type Actor } from "../audit";
import { prisma } from "../db";
import { activeAreas } from "../guide";
import { coreFacts, loadGuide } from "../guide-store";
import { unscoped, withUnit } from "../scope";
import { dueItems, HOOKS, moduleFacts } from "../../modules/hook-registry";
import { workEnvContent } from "../../modules/workenv/content-for";
import { assignmentSchema, readResults, SOURCE, type ReviewResult } from "../../modules/workenv/rules";
import { acknowledgeAssignment, adoptPolicy, endAssignment, reopenPolicy, reviewSourceKey, saveAssignment, savePolicyPart, saveRep, saveReview } from "../../modules/workenv/write";
import { setUpCompany } from "../../packs/setup";

// Arbetsmiljömodulen mot databasen: policyn, skyddsombudet, uppgiftsfördelningen och den årliga
// uppföljningen, kopplingen till guiden och spärren mellan enheter. Körs med `npm run test:db`.
// Företagen är riktiga och blir kvar i testdatabasen.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const mail = (name: string) => `${name}-${stamp}@test.invalid`;
const now = new Date("2026-12-15T08:00:00Z");

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Verkstaden", name: "Anna", email: mail(name.toLowerCase()), pack: "general" });
  if (!made.ok) throw new Error(made.error);
  const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const content = workEnvContent(row.pack);
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const facts = () => withUnit(made.unitId, () => HOOKS.workenv!.facts!());
  return { ...made, row, by: { id: admin.id, name: admin.name, lang: "sv" as const }, content, run, facts };
}

describe("policyn", () => {
  it("skrivs del för del, fastställs när alla är klara och går att öppna igen", async () => {
    const c = await company("Arb1");
    expect(c.row.modules).toContain("workenv");
    const parts = c.content.policy;
    expect(await c.run((db) => savePolicyPart(db, parts, { key: "finns-inte", text: "En text som är lång nog.", done: true }))).toBe("unknown");
    expect(await c.run((db) => savePolicyPart(db, parts, { key: "ansvar", text: "Vd har ansvaret.", done: true }))).toBe("ok");
    expect(await c.run((db) => savePolicyPart(db, parts, { key: "syfte", text: "Alla ska må bra.", done: true }))).toBe("ok");
    // Samma text en gång till: ingen ny rad i ändringsloggen.
    await c.run((db) => savePolicyPart(db, parts, { key: "syfte", text: "Alla ska må bra.", done: true }));
    expect(await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "WorkPolicy" } })).toBe(2);
    let policy = await withUnit(c.unitId, () => prisma.workPolicy.findFirstOrThrow());
    // Klara delar står i policyns ordning, inte i den ordning de sparades.
    expect(policy.doneParts).toEqual(["syfte", "ansvar"]);
    expect(policy.content).toEqual({ ansvar: "Vd har ansvaret.", syfte: "Alla ska må bra." });
    expect(await withUnit(c.unitId, () => prisma.workPolicy.count())).toBe(1);

    expect(await c.run((db) => adoptPolicy(db, c.by, parts, now))).toBe("parts");
    expect(await c.facts()).not.toContain("workenv.policy");
    for (const p of parts.slice(1)) await c.run((db) => savePolicyPart(db, parts, { key: p.key, text: p.template.sv, done: true }));
    expect(await c.run((db) => adoptPolicy(db, c.by, parts, now))).toBe("ok");
    policy = await withUnit(c.unitId, () => prisma.workPolicy.findFirstOrThrow());
    expect(policy).toMatchObject({ adoptedById: c.by.id, adoptedByName: "Anna" });
    expect(await c.facts()).toContain("workenv.policy");
    // En fastställd policy går inte att ändra förrän den öppnas.
    expect(await c.run((db) => savePolicyPart(db, parts, { key: "syfte", text: "Ny text i en fastställd policy.", done: true }))).toBe("locked");
    await c.run((db) => reopenPolicy(db));
    expect(await c.facts()).not.toContain("workenv.policy");
    expect(await c.run((db) => savePolicyPart(db, parts, { key: "syfte", text: "Ny text efter att den öppnats.", done: false }))).toBe("ok");
    expect(await c.run((db) => adoptPolicy(db, c.by, parts, now))).toBe("parts");
  });
});

describe("skyddsombudet", () => {
  it("räknas när det finns ett namn, eller när någon i appen har rollen", async () => {
    const c = await company("Arb2");
    expect(await c.facts()).not.toContain("workenv.rep");
    await c.run((db) => saveRep(db, { kind: "none", name: "", contact: "" }));
    expect(await c.facts()).not.toContain("workenv.rep");
    await c.run((db) => saveRep(db, { kind: "regional", name: "Kim Ek", contact: "IF Metall, 010-123 45 67" }));
    await c.run((db) => saveRep(db, { kind: "regional", name: "Kim Ek", contact: "IF Metall, 010-123 45 67" }));
    expect(await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "SafetyRep" } })).toBe(2);
    expect(await withUnit(c.unitId, () => prisma.safetyRep.count())).toBe(1);
    expect(await c.facts()).toContain("workenv.rep");
    await c.run((db) => saveRep(db, { kind: "none", name: "", contact: "" }));
    expect(await c.facts()).not.toContain("workenv.rep");
    await addPerson(actor, c.unitId, { name: "Lena", email: mail("arb2-lena"), role: "SAFETY_REP" });
    expect(await c.facts()).toContain("workenv.rep");
  });
});

describe("uppgiftsfördelningen", () => {
  it("personen i appen kvitterar själv, en gång; någon utanför skriver under på papper", async () => {
    const c = await company("Arb3");
    const other = await company("Arb3b");
    const bo = await addPerson(actor, c.unitId, { name: "Bo Berg", email: mail("arb3-bo"), role: "STAFF" });
    if (!bo.ok) throw new Error(bo.error);
    const keys = c.content.tasks.map((t) => t.key);
    const input = (extra: Record<string, unknown>) => assignmentSchema(keys).parse({ assigneeRole: "Verkstadschef", assignedBy: "Anna, vd", area: "Verkstaden", tasks: ["ronder", "handelser"], validFrom: "2026-12-15", confirmed: "1", ...extra });
    // En person från ett annat företag går inte att ge uppgifter.
    expect(await c.run((db) => saveAssignment(db, input({ assigneeId: other.by.id })))).toBe("gone");
    const made = await c.run((db) => saveAssignment(db, input({ assigneeId: bo.userId, assigneeName: "Fel namn" })));
    if (made === "gone") throw new Error("gone");
    let a = await withUnit(c.unitId, () => prisma.taskAssignment.findFirstOrThrow({ where: { id: made.id } }));
    // Namnet kommer från personen i appen, inte från formuläret.
    expect(a).toMatchObject({ assigneeId: bo.userId, assigneeName: "Bo Berg", tasks: ["ronder", "handelser"], acknowledgedAt: null, endedAt: null });
    expect(a.validFrom.toISOString().slice(0, 10)).toBe("2026-12-15");
    expect(await c.facts()).toContain("workenv.tasks");

    // Bara den som fick uppgifterna kan kvittera, och bara en gång.
    expect(await c.run((db) => acknowledgeAssignment(db, c.by.id, made.id, now))).toBe(false);
    expect(await c.run((db) => acknowledgeAssignment(db, bo.userId, made.id, now))).toBe(true);
    expect(await c.run((db) => acknowledgeAssignment(db, bo.userId, made.id, now))).toBe(false);

    const paper = await c.run((db) => saveAssignment(db, input({ assigneeId: "", assigneeName: "Kim Konsult", tasks: [], otherTasks: "Kontroll av lyftredskap" })));
    if (paper === "gone") throw new Error("gone");
    a = await withUnit(c.unitId, () => prisma.taskAssignment.findFirstOrThrow({ where: { id: paper.id } }));
    expect(a).toMatchObject({ assigneeId: null, assigneeName: "Kim Konsult", tasks: [], otherTasks: "Kontroll av lyftredskap" });

    // Avslutas, tas aldrig bort.
    expect(await c.run((db) => endAssignment(db, made.id, now))).toBe(true);
    expect(await c.run((db) => endAssignment(db, made.id, now))).toBe(false);
    expect(await c.run((db) => endAssignment(db, paper.id, now))).toBe(true);
    expect(await withUnit(c.unitId, () => prisma.taskAssignment.count())).toBe(2);
    expect(await c.facts()).not.toContain("workenv.tasks");
    const log = await prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "TaskAssignment", rowId: made.id }, orderBy: { seq: "asc" } });
    expect(log.map((l) => l.operation)).toEqual(["INSERT", "UPDATE", "UPDATE"]);
  });
});

describe("den årliga uppföljningen", () => {
  it("en brist blir en åtgärd, högst en öppen per punkt, och uppföljningen syns i guiden och påminnelserna", async () => {
    const c = await company("Arb4");
    const points = c.content.review;
    const results = (issues: Record<string, string>): ReviewResult[] => points.map((p) => ({ key: p.key, text: p.text.sv, result: p.key in issues ? "issue" : "ok", note: issues[p.key] ?? "" }));
    const actions = () => withUnit(c.unitId, () => prisma.action.findMany({ where: { source: SOURCE }, orderBy: { createdAt: "asc" } }));
    expect(await c.facts()).not.toContain("workenv.review");

    const first = await c.run((db) => saveReview(db, c.by, points, results({ halsa: "Sjukfrånvaron är inte uppföljd.", nasta: "" }), "Med skyddsombudet.", now));
    let list = await actions();
    expect(list).toHaveLength(2);
    expect(list.find((a) => a.sourceKey === reviewSourceKey("halsa"))).toMatchObject({ title: "Följ upp sjukfrånvaron och arbetsbelastningen", why: "Sjukfrånvaron är inte uppföljd.", priority: 2, responsibleId: c.by.id });
    expect(list.find((a) => a.sourceKey === reviewSourceKey("nasta"))!.why).toBe("Från den årliga uppföljningen 2026-12-15.");
    // 60 dagar på sig.
    expect(list[0]!.dueDate!.toISOString().slice(0, 10)).toBe("2027-02-13");
    const saved = await withUnit(c.unitId, () => prisma.annualReview.findFirstOrThrow({ where: { id: first.id } }));
    expect(saved).toMatchObject({ doneById: c.by.id, doneByName: "Anna", note: "Med skyddsombudet." });
    const rows = readResults(saved.results);
    expect(rows).toHaveLength(13);
    expect(rows.find((r) => r.key === "halsa")!.action).toEqual({ id: list.find((a) => a.sourceKey === reviewSourceKey("halsa"))!.id, title: "Följ upp sjukfrånvaron och arbetsbelastningen" });
    expect(rows.find((r) => r.key === "policy")!.action).toBeUndefined();

    // Samma brist nästa gång: den öppna åtgärden gäller fortfarande, ingen ny. En ny brist får en ny.
    await c.run((db) => saveReview(db, c.by, points, results({ halsa: "Fortfarande inte.", kunskap: "" }), "", now));
    list = await actions();
    expect(list).toHaveLength(3);
    expect(list.filter((a) => a.sourceKey === reviewSourceKey("halsa"))).toHaveLength(1);

    expect(await c.facts()).toContain("workenv.review");
    const due = await withUnit(c.unitId, () => dueItems({ company: c.row }, "sv"));
    expect(due.find((d) => d.key === "workenv-review")).toMatchObject({ title: "Årlig uppföljning av arbetsmiljöarbetet", due: "2027-12-15", ownerId: null, source: "Arbetsmiljö" });
    expect(due.find((d) => d.key === "workenv-policy")).toBeUndefined();
  });

  it("en uppföljning som är äldre än ett år räknas inte längre", async () => {
    const c = await company("Arb5");
    await c.run((db) => db.annualReview.create({ data: { doneAt: new Date(Date.now() - 400 * 86_400_000), doneByName: "Anna", results: [] } }));
    expect(await c.facts()).not.toContain("workenv.review");
  });
});

describe("guiden och spärren", () => {
  it("guiden besvarar fyra frågor själv när allt är på plats", async () => {
    const c = await company("Arb6");
    const parts = c.content.policy;
    for (const p of parts) await c.run((db) => savePolicyPart(db, parts, { key: p.key, text: p.template.sv, done: true }));
    await c.run((db) => adoptPolicy(db, c.by, parts, now));
    await c.run((db) => saveRep(db, { kind: "own", name: "Lena Holm", contact: "" }));
    await c.run((db) => saveAssignment(db, assignmentSchema(c.content.tasks.map((t) => t.key)).parse({ assigneeName: "Kim Konsult", assigneeRole: "Konsult", assignedBy: "Anna", area: "Lagret", tasks: ["ronder"], validFrom: "2026-12-15", confirmed: "1" })));
    await c.run((db) => saveReview(db, c.by, c.content.review, c.content.review.map((p) => ({ key: p.key, text: p.text.sv, result: "ok" as const, note: "" })), "", new Date()));
    expect((await c.facts()).sort()).toEqual(["workenv.policy", "workenv.rep", "workenv.review", "workenv.tasks"]);
    const guide = activeAreas(c.pack.guide, c.row.modules);
    const state = await withUnit(c.unitId, async () => loadGuide(guide, [...(await coreFacts()), ...(await moduleFacts(c.row))]));
    expect(state.state.areas.find((a) => a.slug === "ansvar")).toMatchObject({ answered: 2, inPlace: 2 });
    expect(state.state.areas.find((a) => a.slug === "arbetsmiljo")).toMatchObject({ answered: 2, inPlace: 2 });
  });

  it("arbetsmiljön hålls isär mellan enheter", async () => {
    const a = await company("Arb7");
    const b = await company("Arb7b");
    await a.run((db) => savePolicyPart(db, a.content.policy, { key: "syfte", text: "Bara hos oss.", done: true }));
    await a.run((db) => saveRep(db, { kind: "own", name: "Lena Holm", contact: "" }));
    const made = await a.run((db) => saveAssignment(db, assignmentSchema(["ronder"]).parse({ assigneeId: a.by.id, assigneeRole: "Vd", assignedBy: "Styrelsen", area: "Allt", tasks: ["ronder"], validFrom: "2026-12-15", confirmed: "1" })));
    if (made === "gone") throw new Error("gone");
    expect(await withUnit(b.unitId, async () => [await prisma.workPolicy.count(), await prisma.safetyRep.count(), await prisma.taskAssignment.count(), await prisma.annualReview.count()])).toEqual([0, 0, 0, 0]);
    expect(await b.facts()).toEqual([]);
    // Den andra enheten når inte fördelningen, varken för att kvittera eller avsluta.
    expect(await b.run((db) => acknowledgeAssignment(db, a.by.id, made.id, now))).toBe(false);
    expect(await b.run((db) => endAssignment(db, made.id, now))).toBe(false);
    // Varje enhet har sin egen policy.
    await b.run((db) => savePolicyPart(db, b.content.policy, { key: "syfte", text: "Hos den andra.", done: false }));
    expect((await withUnit(a.unitId, () => prisma.workPolicy.findFirstOrThrow())).content).toEqual({ syfte: "Bara hos oss." });
  });
});
