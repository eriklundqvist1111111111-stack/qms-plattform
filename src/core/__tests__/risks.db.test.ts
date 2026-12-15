import { describe, expect, it } from "vitest";
import { addPerson } from "../accounts";
import { audited, type Actor } from "../audit";
import { prisma } from "../db";
import { activeAreas } from "../guide";
import { answerQuestion, coreFacts, loadGuide, syncGuide } from "../guide-store";
import { unscoped, withUnit } from "../scope";
import { dueItems, HOOKS, moduleFacts } from "../../modules/hook-registry";
import { riskAreas } from "../../modules/risks/areas";
import { riskSchema, riskSourceKey, SOURCE } from "../../modules/risks/rules";
import { completeReview, deleteOwnRisk, openRiskAction, saveRisk, type Target } from "../../modules/risks/write";
import { setUpCompany } from "../../packs/setup";

// Riskbedömningen mot databasen: vad en risk blir i handlingsplanen, genomgången, kopplingen till guiden
// och spärren mellan enheter. Körs med `npm run test:db`. Företagen är riktiga och blir kvar i testdatabasen.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const mail = (name: string) => `${name}-${stamp}@test.invalid`;
const now = new Date("2026-12-15T08:00:00Z");

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Verkstaden", name: "Anna", email: mail(name.toLowerCase()), pack: "general" });
  if (!made.ok) throw new Error(made.error);
  const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const by = { id: admin.id, name: admin.name, lang: "sv" as const };
  /** Sparar som sidan gör: reglerna avgör vad som gäller, med hänsyn till en öppen åtgärd. */
  const save = (target: Target, fields: Record<string, string>) =>
    withUnit(made.unitId, () =>
      audited(actor, async (db) => {
        const existing = "questionKey" in target ? await db.risk.findFirst({ where: { questionKey: target.questionKey } }) : "riskId" in target ? await db.risk.findFirst({ where: { id: target.riskId } }) : null;
        const parsed = riskSchema(existing ? !!(await openRiskAction(db, existing.id)) : false).parse(fields);
        return saveRisk(db, by, target, parsed, now);
      }),
    );
  const actions = (riskId: string) => withUnit(made.unitId, () => prisma.action.findMany({ where: { source: SOURCE, sourceKey: riskSourceKey(riskId) }, orderBy: { createdAt: "asc" } }));
  return { ...made, row, by, save, actions, areas: riskAreas(row.pack) };
}

const action = (userId: string) => ({ actionTitle: "Bygg in kapen", responsibleId: userId, dueDate: "2027-02-01" });

describe("en risk och dess åtgärd", () => {
  it("paketet Allmänt företag slår på riskerna", async () => {
    const c = await company("Risk1");
    expect(c.row.modules).toContain("risks");
    expect(c.areas.flatMap((a) => a.questions).length).toBe(35);
  });

  it("en hög risk lägger en åtgärd i handlingsplanen; Ja bockar av den", async () => {
    const c = await company("Risk2");
    const saved = await c.save({ questionKey: "lokaler.buller" }, { answer: "NO", probability: "3", consequence: "2", note: "Kapen hörs överallt.", ...action(c.by.id) });
    if (typeof saved === "string") throw new Error(saved);
    const risk = await withUnit(c.unitId, () => prisma.risk.findFirstOrThrow({ where: { id: saved.id } }));
    expect(risk).toMatchObject({ questionKey: "lokaler.buller", answer: "NO", probability: 3, consequence: 2, note: "Kapen hörs överallt.", answeredById: c.by.id });
    let list = await c.actions(saved.id);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ title: "Bygg in kapen", why: "Kapen hörs överallt.", priority: 1, responsibleId: c.by.id, doneAt: null });
    expect(list[0]!.dueDate!.toISOString().slice(0, 10)).toBe("2027-02-01");

    // Samma bedömning en gång till: ingen ny åtgärd, och ingen ny rad i ändringsloggen.
    await c.save({ questionKey: "lokaler.buller" }, { answer: "NO", probability: "3", consequence: "2", note: "Kapen hörs överallt." });
    expect(await c.actions(saved.id)).toHaveLength(1);
    expect(await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "Risk" } })).toBe(1);

    // Nivån sänks: åtgärden ligger kvar tills frågan besvaras med Ja eller Gäller inte oss.
    await c.save({ questionKey: "lokaler.buller" }, { answer: "NO", probability: "1", consequence: "2", note: "Kapen är inbyggd." });
    expect((await c.actions(saved.id))[0]!.doneAt).toBeNull();
    await c.save({ questionKey: "lokaler.buller" }, { answer: "YES" });
    list = await c.actions(saved.id);
    expect(list[0]).toMatchObject({ doneById: c.by.id, doneComment: "Besvarat Ja i riskbedömningen." });
    expect((await withUnit(c.unitId, () => prisma.risk.findFirstOrThrow({ where: { id: saved.id } })))).toMatchObject({ answer: "YES", probability: null, consequence: null, note: "" });
    expect(await withUnit(c.unitId, () => prisma.risk.count())).toBe(1);

    // En risk igen: den klara åtgärden räknas inte, så en hög risk kräver en ny.
    expect(() => riskSchema(false).parse({ answer: "NO", probability: "3", consequence: "3" })).toThrow();
    await c.save({ questionKey: "lokaler.buller" }, { answer: "NO", probability: "3", consequence: "3", ...action(c.by.id) });
    expect(await c.actions(saved.id)).toHaveLength(2);
  });

  it("en lägre risk får ingen åtgärd om man inte väljer det, och ansvarig måste finnas på enheten", async () => {
    const c = await company("Risk3");
    const other = await company("Risk3b");
    const low = await c.save({ questionKey: "belastning.lyft" }, { answer: "NO", probability: "1", consequence: "1" });
    if (typeof low === "string") throw new Error(low);
    expect(await c.actions(low.id)).toHaveLength(0);
    // En ansvarig från ett annat företag går inte: inget sparas.
    expect(await c.save({ questionKey: "kemi.datablad" }, { answer: "NO", probability: "2", consequence: "2", addAction: "1", ...action(other.by.id) })).toBe("responsible");
    expect(await withUnit(c.unitId, () => prisma.risk.count({ where: { questionKey: "kemi.datablad" } }))).toBe(0);
    const medium = await c.save({ questionKey: "kemi.datablad" }, { answer: "NO", probability: "2", consequence: "2", addAction: "1", ...action(c.by.id) });
    if (typeof medium === "string") throw new Error(medium);
    expect((await c.actions(medium.id))[0]).toMatchObject({ priority: 2, why: "Från riskbedömningen." });
  });

  it("egna risker: läggs till, ändras och tas bort med sin öppna åtgärd", async () => {
    const c = await company("Risk4");
    const own = await c.save({ title: "Klämrisk vid kantpressen" }, { answer: "NO", probability: "2", consequence: "3", ...action(c.by.id) });
    if (typeof own === "string") throw new Error(own);
    expect(await withUnit(c.unitId, () => prisma.risk.findFirstOrThrow({ where: { id: own.id } }))).toMatchObject({ questionKey: null, title: "Klämrisk vid kantpressen", probability: 2, consequence: 3 });
    expect(await c.actions(own.id)).toHaveLength(1);
    // En till egen risk går bra: bara frågorna är unika per enhet.
    const second = await c.save({ title: "Fall från lastkajen" }, { answer: "NO", probability: "1", consequence: "2" });
    if (typeof second === "string") throw new Error(second);
    await c.save({ riskId: own.id }, { answer: "NO", probability: "1", consequence: "3" });
    expect((await withUnit(c.unitId, () => prisma.risk.findFirstOrThrow({ where: { id: own.id } }))).probability).toBe(1);
    // En fråga går inte att ändra eller ta bort som om den vore en egen risk.
    const question = await c.save({ questionKey: "lokaler.golv" }, { answer: "YES" });
    if (typeof question === "string") throw new Error(question);
    expect(await withUnit(c.unitId, () => audited(actor, (db) => saveRisk(db, c.by, { riskId: question.id }, riskSchema(false).parse({ answer: "NA" }), now)))).toBe("gone");
    expect(await withUnit(c.unitId, () => audited(actor, (db) => deleteOwnRisk(db, question.id)))).toBe(false);
    expect(await withUnit(c.unitId, () => audited(actor, (db) => deleteOwnRisk(db, own.id)))).toBe(true);
    expect(await c.actions(own.id)).toHaveLength(0);
    expect(await withUnit(c.unitId, () => prisma.risk.count())).toBe(2);
  });
});

describe("genomgången", () => {
  it("kräver att alla frågor är besvarade, sparar läget och syns i Året, påminnelserna och guiden", async () => {
    const c = await company("Risk5");
    const keys = c.areas.flatMap((a) => a.questions.map((q) => q.key));
    const review = (note = "") => withUnit(c.unitId, () => audited(actor, (db) => completeReview(db, c.by, keys, note, now)));
    expect(await review()).toEqual({ missing: 35 });
    await withUnit(c.unitId, () => audited(actor, (db) => db.risk.createMany({ data: keys.slice(2).map((questionKey) => ({ questionKey, answer: "YES" as const })) })));
    expect(await review()).toEqual({ missing: 2 });
    await c.save({ questionKey: keys[0]! }, { answer: "NO", probability: "3", consequence: "3", ...action(c.by.id) });
    await c.save({ questionKey: keys[1]! }, { answer: "NO", probability: "1", consequence: "2" });
    await c.save({ title: "Egen risk" }, { answer: "NO", probability: "2", consequence: "2" });
    const facts = () => withUnit(c.unitId, async () => [...(await coreFacts()), ...(await moduleFacts(c.row))]);
    expect(await facts()).not.toContain("risks.done");

    // Guiden hade ett Nej på frågan om riskbedömning: en åtgärd i handlingsplanen.
    const guide = activeAreas(c.pack.guide, c.row.modules);
    await withUnit(c.unitId, () => audited(actor, (db) => answerQuestion(db, guide, "risker.bedomning", "NO", { userId: c.by.id, lang: "sv", doneComment: "" }, now)));

    const done = await review("Med skyddsombudet.");
    expect(done).toHaveProperty("id");
    const row = await withUnit(c.unitId, () => prisma.riskReview.findFirstOrThrow());
    expect(row).toMatchObject({ doneById: c.by.id, doneByName: "Anna", note: "Med skyddsombudet.", high: 1, medium: 1, low: 1 });

    // Guiden ser det, besvarar frågan själv och bockar av sin åtgärd.
    expect(await facts()).toContain("risks.done");
    expect(await withUnit(c.unitId, async () => syncGuide(guide, await facts(), "Appen ser att det är gjort.", now))).toBe(1);
    const state = await withUnit(c.unitId, async () => loadGuide(guide, await facts()));
    expect(state.data.facts.has("risks.done")).toBe(true);
    expect(state.state.areas.find((a) => a.slug === "risker")).toMatchObject({ answered: 1, inPlace: 1 });

    // Nästa genomgång, ett år efter, går till påminnelserna.
    const due = await withUnit(c.unitId, () => dueItems({ company: c.row }, "sv"));
    expect(due.find((d) => d.key === "risks-review")).toMatchObject({ title: "Se över riskbedömningen", due: "2027-12-15", ownerId: null, source: "Risker" });
    expect(await withUnit(c.unitId, () => HOOKS.risks!.facts!())).toEqual(["risks.done"]);
  });

  it("en genomgång som är äldre än ett år räknas inte längre", async () => {
    const c = await company("Risk6");
    await withUnit(c.unitId, () => audited(actor, (db) => db.riskReview.create({ data: { doneAt: new Date(Date.now() - 400 * 86_400_000), doneByName: "Anna" } })));
    expect(await withUnit(c.unitId, () => HOOKS.risks!.facts!())).toEqual([]);
  });
});

describe("spärren", () => {
  it("riskbedömningen hålls isär mellan enheter", async () => {
    const a = await company("Risk7");
    const b = await company("Risk7b");
    const saved = await a.save({ questionKey: "lokaler.luft" }, { answer: "NO", probability: "3", consequence: "3", ...action(a.by.id) });
    if (typeof saved === "string") throw new Error(saved);
    await addPerson(actor, a.unitId, { name: "Bo", email: mail("risk7-bo"), role: "STAFF" });
    expect(await withUnit(b.unitId, () => prisma.risk.count())).toBe(0);
    expect(await withUnit(b.unitId, () => prisma.action.count({ where: { source: SOURCE } }))).toBe(0);
    expect(await withUnit(b.unitId, () => prisma.risk.findFirst({ where: { id: saved.id } }))).toBeNull();
    // Samma fråga går att besvara på den andra enheten, och den andras rad går inte att nå.
    await b.save({ questionKey: "lokaler.luft" }, { answer: "YES" });
    expect(await withUnit(b.unitId, () => audited(actor, (db) => deleteOwnRisk(db, saved.id)))).toBe(false);
    expect((await withUnit(a.unitId, () => prisma.risk.findFirstOrThrow())).answer).toBe("NO");
  });
});
