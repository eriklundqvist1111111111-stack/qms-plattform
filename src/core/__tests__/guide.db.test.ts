import { describe, expect, it } from "vitest";
import { addPerson } from "../accounts";
import { audited, type Actor } from "../audit";
import { prisma } from "../db";
import { activeAreas, GUIDE_SOURCE } from "../guide";
import { resetDemo } from "../demo";
import { answerQuestion, coreFacts, GUIDE_ACTOR, loadGuide, syncGuide } from "../guide-store";
import { unscoped, withUnit } from "../scope";
import { seedModuleDemos } from "../../modules/demo";
import { moduleFacts } from "../../modules/hook-registry";
import { DEMO_PACK, seedDemoGuide } from "../../packs/demo";
import { packOf } from "../../packs/registry";
import { setUpCompany } from "../../packs/setup";

// Paketen och Kom igång-guiden mot databasen: ett nytt företag får sitt paket, svaren blir åtgärder, och
// appen bockar själv av det den ser är gjort. Körs med `npm run test:db`. Företagen är riktiga och blir
// kvar i testdatabasen.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const mail = (name: string) => `${name}-${stamp}@test.invalid`;
const now = new Date("2026-12-15T08:00:00Z");

async function company(pack: string, name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Verkstaden", name: "Anna", email: mail(name.toLowerCase()), pack });
  if (!made.ok) throw new Error(made.error);
  const c = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  return { ...made, row: c, adminId: admin.id, areas: activeAreas(made.pack.guide, c.modules) };
}

describe("ett nytt företag med paket", () => {
  it("Allmänt företag: paketets moduler är på, och dokumenten har paketets områden", async () => {
    const c = await company("general", "Allmant");
    expect(c.row.pack).toBe("general");
    // Paketets moduler, i menyns ordning (ett test i src/packs kontrollerar ordningen).
    expect(c.row.modules).toEqual(packOf("general").modules);
    expect(c.row.modules).toEqual(expect.arrayContaining(["reports", "checks", "documents", "year"]));
    expect(c.token.length).toBeGreaterThan(20);
    const areas = await withUnit(c.unitId, () => prisma.documentArea.findMany({ orderBy: { name: "asc" } }));
    expect(areas.map((a) => a.name)).toEqual(["Arbetsmiljö", "Brandskydd", "Kvalitet"]);
    expect(await withUnit(c.unitId, () => prisma.invitation.count())).toBe(1);
  });

  it("Bara dokumenten: bara dokumenten är på, och guiden är kort", async () => {
    const c = await company("documents", "Dokument");
    expect(c.row.modules).toEqual(["documents"]);
    expect(c.areas.map((a) => a.slug)).toEqual(["dokument", "appen"]);
    expect(c.areas.flatMap((a) => a.questions).length).toBe(6);
  });

  it("en e-postadress som redan används stoppas, utan att ett halvt företag blir kvar", async () => {
    const before = await unscoped(() => prisma.company.count());
    expect(await setUpCompany({ company: `Dubbel ${stamp}`, name: "Anna", email: mail("allmant"), pack: "general" })).toEqual({ ok: false, error: "email-used" });
    expect(await unscoped(() => prisma.company.count())).toBe(before);
  });
});

describe("svaren i guiden", () => {
  const by = (userId: string) => ({ userId, lang: "sv" as const, doneComment: "Besvarat Ja i guiden." });
  const guideActions = (unitId: string, key: string) => withUnit(unitId, () => prisma.action.findMany({ where: { source: GUIDE_SOURCE, sourceKey: key }, orderBy: { createdAt: "asc" } }));

  it("Nej blir en åtgärd med ansvarig och datum, en per fråga; Ja bockar av den", async () => {
    const c = await company("general", "Svar");
    const answer = (key: string, value: "YES" | "NO" | "UNSURE") => withUnit(c.unitId, () => audited(actor, (db) => answerQuestion(db, c.areas, key, value, by(c.adminId), now)));
    expect(await answer("risker.bedomning", "NO")).toBe(true);
    let actions = await guideActions(c.unitId, "risker.bedomning");
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ title: "Gör en skriftlig riskbedömning av arbetet", priority: 1, responsibleId: c.adminId, doneAt: null });
    // Viktigast: klar inom 30 dagar.
    expect(actions[0]!.dueDate!.toISOString().slice(0, 10)).toBe("2027-01-14");

    // Samma svar igen, eller Vet inte, ger ingen ny åtgärd.
    await answer("risker.bedomning", "NO");
    await answer("risker.bedomning", "UNSURE");
    expect(await guideActions(c.unitId, "risker.bedomning")).toHaveLength(1);
    expect(await withUnit(c.unitId, () => prisma.guideAnswer.count({ where: { questionKey: "risker.bedomning" } }))).toBe(1);

    // Åtgärden är inte klar: frågan är besvarad men inte på plats.
    const facts = () => withUnit(c.unitId, async () => [...(await coreFacts()), ...(await moduleFacts(c.row))]);
    let guide = await withUnit(c.unitId, async () => loadGuide(c.areas, await facts()));
    expect(guide.state.areas.find((a) => a.slug === "risker")).toMatchObject({ answered: 1, inPlace: 0, tone: "started" });

    await answer("risker.bedomning", "YES");
    actions = await guideActions(c.unitId, "risker.bedomning");
    expect(actions[0]).toMatchObject({ doneById: c.adminId, doneComment: "Besvarat Ja i guiden." });
    expect(actions[0]!.doneAt).not.toBeNull();

    // Nej igen: en ny öppen åtgärd, och den gamla klara gör inte frågan klar.
    await answer("risker.bedomning", "NO");
    expect(await guideActions(c.unitId, "risker.bedomning")).toHaveLength(2);
    guide = await withUnit(c.unitId, async () => loadGuide(c.areas, await facts()));
    expect(guide.data.doneKeys.has("risker.bedomning")).toBe(false);

    // Svaret står i ändringsloggen.
    const log = await prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "GuideAnswer" }, orderBy: { seq: "asc" } });
    expect(log.map((l) => l.operation)).toEqual(["INSERT", "UPDATE", "UPDATE", "UPDATE"]);
    expect(log[0]!.newData).toMatchObject({ questionKey: "risker.bedomning", value: "NO" });
  });

  it("en fråga som inte finns i företagets guide sparas inte", async () => {
    const c = await company("documents", "Okand");
    const answer = (key: string) => withUnit(c.unitId, () => audited(actor, (db) => answerQuestion(db, c.areas, key, "NO", by(c.adminId), now)));
    // Frågan finns i Allmänt företag, men inte i Bara dokumenten. Året är avstängt, så den frågan ställs inte heller.
    expect(await answer("risker.bedomning")).toBe(false);
    expect(await answer("appen.aret")).toBe(false);
    expect(await withUnit(c.unitId, () => prisma.guideAnswer.count())).toBe(0);
    expect(await withUnit(c.unitId, () => prisma.action.count())).toBe(0);
  });

  it("appen besvarar själv det den ser, och bockar av åtgärden", async () => {
    const c = await company("general", "Auto");
    const answer = (key: string) => withUnit(c.unitId, () => audited(actor, (db) => answerQuestion(db, c.areas, key, "NO", by(c.adminId), now)));
    const facts = () => withUnit(c.unitId, async () => [...(await coreFacts()), ...(await moduleFacts(c.row))]);
    expect(await facts()).toEqual([]);
    await answer("dokument.register");
    await answer("appen.personer");
    await answer("dokument.agare");
    // Inget är gjort än: inget bockas av.
    expect(await withUnit(c.unitId, async () => syncGuide(c.areas, await facts(), "Appen ser att det är gjort.", now))).toBe(0);

    // Ett dokument läggs in, och en person till får inloggning.
    await withUnit(c.unitId, () =>
      audited(actor, async (db) => {
        const area = await db.documentArea.findFirstOrThrow();
        const type = await db.documentType.findFirstOrThrow();
        await db.document.create({ data: { code: "RUT-001", title: "Första rutinen", areaId: area.id, typeId: type.id } });
      }),
    );
    await addPerson(actor, c.unitId, { name: "Bo", email: mail("auto-bo"), role: "STAFF" });
    expect((await facts()).sort()).toEqual(["core.people", "documents.any"]);

    const guide = await withUnit(c.unitId, async () => loadGuide(c.areas, await facts()));
    expect(guide.state.areas.find((a) => a.slug === "dokument")).toMatchObject({ answered: 2, inPlace: 1 });

    expect(await withUnit(c.unitId, async () => syncGuide(c.areas, await facts(), "Appen ser att det är gjort.", now))).toBe(2);
    expect((await guideActions(c.unitId, "dokument.register"))[0]).toMatchObject({ doneComment: "Appen ser att det är gjort.", doneById: null });
    expect((await guideActions(c.unitId, "appen.personer"))[0]!.doneAt).not.toBeNull();
    // Frågan utan uppgift står kvar som öppen åtgärd.
    expect((await guideActions(c.unitId, "dokument.agare"))[0]!.doneAt).toBeNull();
    // En gång till: inget kvar att göra.
    expect(await withUnit(c.unitId, async () => syncGuide(c.areas, await facts(), "x", now))).toBe(0);
    // Det appen gör står i ändringsloggen i guidens namn.
    const log = await prisma.auditLog.findFirstOrThrow({ where: { companyId: c.companyId, tableName: "Action", operation: "UPDATE" }, orderBy: { seq: "desc" } });
    expect(log.actorName).toBe(GUIDE_ACTOR.name);
  });

  it("svaren hålls isär mellan enheter", async () => {
    const a = await company("general", "EnhetA");
    const b = await company("general", "EnhetB");
    await withUnit(a.unitId, () => audited(actor, (db) => answerQuestion(db, a.areas, "ansvar.arbetsmiljo", "NO", by(a.adminId), now)));
    expect(await withUnit(b.unitId, () => prisma.guideAnswer.count())).toBe(0);
    expect(await withUnit(b.unitId, () => prisma.action.count({ where: { source: GUIDE_SOURCE } }))).toBe(0);
    const guide = await withUnit(b.unitId, () => loadGuide(b.areas, []));
    expect(guide.state.answered).toBe(0);
    // Samma fråga går att besvara på den andra enheten.
    await withUnit(b.unitId, () => audited(actor, (db) => answerQuestion(db, b.areas, "ansvar.arbetsmiljo", "YES", by(b.adminId), now)));
    expect((await withUnit(a.unitId, () => prisma.guideAnswer.findFirstOrThrow())).value).toBe("NO");
  });

  it("demon har guiden halvvägs, utan nya åtgärder, och ett avbrutet bygge lämnar den gamla demon kvar", async () => {
    await resetDemo({ modules: packOf(DEMO_PACK).modules, pack: DEMO_PACK, seed: async (db, ids) => { await seedModuleDemos(db, ids); await seedDemoGuide(db, ids); } });
    const demo = await prisma.company.findFirstOrThrow({ where: { name: "Lindqvist Mekaniska", isDemo: true }, include: { units: true } });
    expect(demo.pack).toBe("general");
    const areas = activeAreas(packOf(demo.pack).guide, demo.modules);
    const unitId = demo.units[0]!.id;
    expect(await withUnit(unitId, () => prisma.action.count({ where: { source: GUIDE_SOURCE } }))).toBe(0);
    const guide = await withUnit(unitId, async () => loadGuide(areas, [...(await coreFacts()), ...(await moduleFacts(demo))]));
    // 18 svar från demon (ett av dem om krisplanen, som appen också ser själv), och åtta frågor som appen
    // besvarar själv (dokument, fyra i appen, två om brandskyddet, och ledningens genomgång).
    expect(guide.state).toMatchObject({ total: 37, answered: 26, next: "brandskydd" });

    // Går något fel när den nya demon läggs in händer ingenting: den gamla finns kvar, med allt sitt.
    await expect(resetDemo({ seed: async () => { throw new Error("avbrutet"); } })).rejects.toThrow("avbrutet");
    const after = await prisma.company.findMany({ where: { name: "Lindqvist Mekaniska", isDemo: true } });
    expect(after.map((c) => c.id)).toEqual([demo.id]);
    expect(await withUnit(unitId, () => prisma.guideAnswer.count())).toBe(18);
  });
});
