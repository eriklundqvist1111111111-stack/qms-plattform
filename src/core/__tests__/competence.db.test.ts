import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { addMonths, todayIso } from "../dates";
import { prisma } from "../db";
import { unscoped, withUnit } from "../scope";
import { competenceContent } from "../../modules/competence/content-for";
import { recordSchema } from "../../modules/competence/rules";
import { expiring, loadCompetence } from "../../modules/competence/store";
import { addRecords, createSkill, createStaff, removeRecord, setIntroPoint, setSkillActive, setStaffActive, updateSkill, updateStaff } from "../../modules/competence/write";
import { dueItems, HOOKS } from "../../modules/hook-registry";
import { setUpCompany } from "../../packs/setup";

// Kompetensregistret mot databasen: personalen, kompetenserna, tillfällena, introduktionen, kopplingen till
// översikten, guiden och påminnelserna, och spärren mellan enheter.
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
  const facts = () => withUnit(made.unitId, () => HOOKS.competence!.facts!());
  const load = () => withUnit(made.unitId, () => loadCompetence(30));
  const staff = async (staffName: string, userId = "") => ((await run((db) => createStaff(db, { name: staffName, title: "", userId }))) as { id: string }).id;
  const skill = async (skillName: string, validMonths: number | null, forAll = false) => ((await run((db) => createSkill(db, { name: skillName, validMonths, forAll }))) as { id: string }).id;
  const record = (skillId: string, staffIds: string[], takenAt: string, expiresAt = "") => run((db) => addRecords(db, recordSchema(today).parse({ skillId, staffIds, takenAt, expiresAt })));
  const ctx = { user: { unitId: made.unitId, id: admin.id }, lang: "sv" as const, now: new Date() } as Parameters<NonNullable<(typeof HOOKS)[string]["todo"]>>[0];
  return { ...made, row, admin, run, facts, load, staff, skill, record, ctx };
}

describe("personalen och kompetenserna", () => {
  it("modulen är på från början, och namnen kan inte finnas två gånger", async () => {
    const c = await company("Komp1");
    expect(c.row.modules).toContain("competence");
    const omar = await c.staff("Omar Said", c.admin.id);
    expect(await c.run((db) => createStaff(db, { name: "omar said", title: "", userId: "" }))).toBe("used");
    expect(await c.run((db) => createStaff(db, { name: "Elin Vik", title: "", userId: "finns-inte" }))).toBe("user");
    const truck = await c.skill("Truckförare", null);
    expect(await c.run((db) => createSkill(db, { name: "TRUCKFÖRARE", validMonths: 12, forAll: false }))).toBe("used");
    const elin = await c.staff("Elin Vik");
    expect(await c.run((db) => updateStaff(db, elin, { name: "Omar Said", title: "", userId: "" }))).toBe("used");
    // Samma uppgifter en gång till: ingen ny rad i ändringsloggen.
    expect(await c.run((db) => updateStaff(db, omar, { name: "Omar Said", title: "", userId: c.admin.id }))).toBe("ok");
    expect(await c.run((db) => updateSkill(db, truck, { name: "Truckförare", validMonths: null, forAll: false }))).toBe("ok");
    expect(await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: { in: ["Staff", "Skill"] } } })).toBe(3);
  });

  it("ett tillfälle sparas per person, med slutdatum från giltighetstiden, och det senaste gäller", async () => {
    const c = await company("Komp2");
    const [omar, elin] = [await c.staff("Omar Said"), await c.staff("Elin Vik")];
    const hlr = await c.skill("Första hjälpen och HLR", 12);
    const brand = await c.skill("Brandskyddsutbildning", 36, true);
    expect(await c.record(hlr, [omar, elin, "finns-inte"], addMonths(today, -14))).toBe(2);
    let data = await c.load();
    const cells = (id: string) => data.people.find((p) => p.id === id)!.cells.map((x) => [x.skillName, x.status === "missing" ? "missing" : x.status.kind, x.record?.expiresAt ?? null]);
    // HLR gick ut för två månader sedan, och brandskyddsutbildningen som alla ska ha saknas.
    expect(cells(omar)).toEqual([["Brandskyddsutbildning", "missing", null], ["Första hjälpen och HLR", "expired", addMonths(today, -2)]]);
    expect(data.total).toEqual({ expired: 2, soon: 0, missing: 2 });

    // Omar går kursen igen, och får brandskyddsutbildningen med ett eget slutdatum.
    await c.record(hlr, [omar], today);
    await c.record(brand, [omar], addMonths(today, -1), addMonths(today, 2));
    data = await c.load();
    expect(cells(omar)).toEqual([["Brandskyddsutbildning", "valid", addMonths(today, 2)], ["Första hjälpen och HLR", "valid", addMonths(today, 12)]]);
    expect(data.total).toEqual({ expired: 1, soon: 0, missing: 1 });
    expect(data.holders.get(hlr)).toBe(2);
    // Namnen står på raden, så att ändringsloggen går att läsa.
    const log = await prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "StaffSkill" } });
    expect(log).toHaveLength(4);
    expect(log[0]!.newData).toMatchObject({ staffName: expect.stringMatching(/Omar Said|Elin Vik/), skillName: "Första hjälpen och HLR" });

    // Tas det senaste bort gäller det förra igen.
    const latest = data.people.find((p) => p.id === omar)!.cells[1]!.record!;
    await c.run((db) => removeRecord(db, latest.id));
    data = await c.load();
    expect(cells(omar)[1]).toEqual(["Första hjälpen och HLR", "expired", addMonths(today, -2)]);
  });

  it("ändrad giltighetstid gäller nya tillfällen, och ett nytt namn följer med till raderna", async () => {
    const c = await company("Komp3");
    const omar = await c.staff("Omar Said");
    const hlr = await c.skill("HLR", 12);
    await c.record(hlr, [omar], addMonths(today, -3));
    await c.run((db) => updateSkill(db, hlr, { name: "Första hjälpen", validMonths: 24, forAll: false }));
    await c.run((db) => updateStaff(db, omar, { name: "Omar Saidi", title: "Truckförare", userId: "" }));
    const rows = await withUnit(c.unitId, () => prisma.staffSkill.findMany());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ staffName: "Omar Saidi", skillName: "Första hjälpen" });
    expect(rows[0]!.expiresAt!.toISOString().slice(0, 10)).toBe(addMonths(today, 9));
    // En avstängd kompetens går inte att registrera, och syns inte hos personen.
    await c.run((db) => setSkillActive(db, hlr, false));
    expect(await c.record(hlr, [omar], today)).toBe("skill");
    expect((await c.load()).people[0]!.cells).toEqual([]);
  });
});

describe("översikten, Året och påminnelserna", () => {
  it("det som har gått ut hamnar överst på översikten och vid menyvalet", async () => {
    const c = await company("Komp4");
    const hooks = HOOKS.competence!;
    const [omar, elin] = [await c.staff("Omar Said", c.admin.id), await c.staff("Elin Vik")];
    const heta = await c.skill("Heta arbeten", 60);
    const truck = await c.skill("Truckförare", null);
    expect(await hooks.todo!(c.ctx)).toEqual([]);
    expect(await hooks.badge!(c.ctx)).toBeNull();
    expect(await hooks.scheduled!(c.ctx)).toBeNull();

    await c.record(heta, [omar], addMonths(today, -61));
    await c.record(truck, [omar, elin], addMonths(today, -61));
    const todo = await hooks.todo!(c.ctx);
    expect(todo).toEqual([expect.objectContaining({ title: "Heta arbeten har gått ut för Omar Said", href: `/competence/${omar}`, urgent: true })]);
    expect(await hooks.badge!(c.ctx)).toEqual({ count: 1, label: "har gått ut", hot: true });
    await c.record(heta, [elin], addMonths(today, -70));
    expect(await hooks.todo!(c.ctx)).toEqual([expect.objectContaining({ title: "2 kurser och intyg har gått ut", href: "/competence", urgent: true })]);

    // Året och påminnelserna får det som har ett slutdatum. Truckkortet gäller tills vidare.
    const year = await hooks.scheduled!(c.ctx);
    expect(year!.items.map((i) => [i.name, i.nextAt])).toEqual([["Heta arbeten: Elin Vik", addMonths(today, -10)], ["Heta arbeten: Omar Said", addMonths(today, -1)]]);
    const due = (await withUnit(c.unitId, () => dueItems({ company: c.row }, "sv"))).filter((d) => d.key.startsWith("competence:"));
    // Har personen en inloggning går påminnelsen till hen.
    expect(due.map((d) => [d.title, d.ownerId, d.source])).toEqual([["Heta arbeten: Elin Vik", null, "Kompetens"], ["Heta arbeten: Omar Said", c.admin.id, "Kompetens"]]);

    // Den som har slutat räknas inte längre.
    await c.run((db) => setStaffActive(db, elin, false));
    expect((await withUnit(c.unitId, () => expiring(30))).map((e) => e.name)).toEqual(["Omar Said"]);
    expect((await c.load()).total).toEqual({ expired: 1, soon: 0, missing: 0 });
    await c.run((db) => setStaffActive(db, elin, true));
    expect(await withUnit(c.unitId, () => expiring(30))).toHaveLength(2);
  });
});

describe("introduktionen", () => {
  it("bockas av punkt för punkt, och guiden ser när den är klar", async () => {
    const c = await company("Komp5");
    const points = competenceContent(c.row.pack).intro;
    const omar = await c.staff("Omar Said");
    expect(await c.facts()).toEqual([]);
    expect(await c.run((db) => setIntroPoint(db, omar, points, "finns-inte", true))).toBe(false);
    for (const p of points.slice(1)) await c.run((db) => setIntroPoint(db, omar, points, p.key, true));
    // Samma punkt en gång till: ingen ny rad i ändringsloggen.
    await c.run((db) => setIntroPoint(db, omar, points, points[1]!.key, true));
    expect(await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "Staff", operation: "UPDATE" } })).toBe(points.length - 1);
    let row = await withUnit(c.unitId, () => prisma.staff.findFirstOrThrow());
    expect(row.introDoneAt).toBeNull();
    expect(await c.facts()).toEqual([]);

    await c.run((db) => setIntroPoint(db, omar, points, points[0]!.key, true));
    row = await withUnit(c.unitId, () => prisma.staff.findFirstOrThrow());
    // Punkterna sparas i listans ordning, oavsett i vilken ordning de bockades av.
    expect(row.introDone).toEqual(points.map((p) => p.key));
    expect(row.introDoneAt).not.toBeNull();
    expect(await c.facts()).toEqual(["competence.intro"]);

    // Bockas något ur är introduktionen inte klar längre.
    await c.run((db) => setIntroPoint(db, omar, points, points[2]!.key, false));
    expect((await withUnit(c.unitId, () => prisma.staff.findFirstOrThrow())).introDoneAt).toBeNull();
    expect(await c.facts()).toEqual([]);
  });
});

describe("spärren", () => {
  it("kompetensregistret hålls isär mellan enheter", async () => {
    const a = await company("Komp6");
    const b = await company("Komp6b");
    const omar = await a.staff("Omar Said");
    const hlr = await a.skill("HLR", 12);
    await a.record(hlr, [omar], addMonths(today, -13));
    expect(await withUnit(b.unitId, async () => [await prisma.staff.count(), await prisma.skill.count(), await prisma.staffSkill.count()])).toEqual([0, 0, 0]);
    expect(await HOOKS.competence!.todo!(b.ctx)).toEqual([]);
    // Den andra enheten kan använda samma namn, och når inte den förstas rader.
    await b.staff("Omar Said");
    const other = await b.skill("HLR", 12);
    expect(await b.record(other, [omar], today)).toBe(0);
    expect(await b.record(hlr, [omar], today)).toBe("skill");
    expect(await b.run((db) => updateStaff(db, omar, { name: "Någon annan", title: "", userId: "" }))).toBe("gone");
    expect(await b.run((db) => createStaff(db, { name: "Elin Vik", title: "", userId: a.admin.id }))).toBe("user");
    expect((await withUnit(a.unitId, () => prisma.staff.findFirstOrThrow())).name).toBe("Omar Said");
  });
});
