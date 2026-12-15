import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { toIso, todayIso } from "../dates";
import { prisma } from "../db";
import { unscoped, withUnit } from "../scope";
import { messages as checkMessages } from "../../modules/checks/messages";
import { nextDate } from "../../modules/checks/rules";
import { saveRun } from "../../modules/checks/run-write";
import { checklistRows, counts } from "../../modules/checks/store";
import { complianceContent } from "../../modules/compliance/content-for";
import { activeLists } from "../../modules/compliance/rules";
import { chosenLists, loadLists } from "../../modules/compliance/store";
import { dueItems, evidenceFor, HOOKS } from "../../modules/hook-registry";
import { logsContent } from "../../modules/logs/content-for";
import { pointSchema, strictProblem } from "../../modules/logs/rules";
import { loadPoints } from "../../modules/logs/store";
import { addReading, createPoint } from "../../modules/logs/write";
import { riskAreas } from "../../modules/risks/areas";
import { guideAreas } from "../../packs/guide-for";
import { setUpCompany } from "../../packs/setup";

// Paketet Kök mot databasen: ett kök läggs upp med sina moduler, loggarna har livsmedelsreglernas gränser,
// kravlistan för livsmedelskontrollen får underlag från loggarna, och en kontroll som görs varje dag blir
// aldrig försenad. Körs med `npm run test:db`. Företagen är riktiga och blir kvar i testdatabasen.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const today = todayIso();

async function kitchen(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Köket", name: "Karin", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "kitchen" });
  if (!made.ok) throw new Error(made.error);
  const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const ctx = { user: { unitId: made.unitId, id: admin.id }, lang: "sv" as const, now: new Date() } as Parameters<NonNullable<(typeof HOOKS)[string]["todo"]>>[0];
  return { ...made, row, admin, run, ctx, by: { id: admin.id, name: admin.name, lang: "sv" as const } };
}

describe("ett kök läggs upp", () => {
  it("med paketets moduler, guidens frågor, riskerna och kravlistan för livsmedelskontrollen", async () => {
    const c = await kitchen("Kok1");
    expect(c.row.pack).toBe("kitchen");
    expect(c.row.modules).toEqual(["reports", "checks", "logs", "deliveries", "allergens", "risks", "workenv", "fire", "crisis", "competence", "suppliers", "compliance", "documents", "year"]);
    expect(guideAreas(c.row).map((a) => a.slug)).toEqual(["ansvar", "egenkontroll", "arbetsmiljo", "brandskydd", "dokument", "appen"]);
    expect(riskAreas(c.row.pack).flatMap((a) => a.questions)).toHaveLength(43);
    // Dokumentens områden kommer från paketet.
    expect((await withUnit(c.unitId, () => prisma.documentArea.findMany({ orderBy: { name: "asc" } }))).map((a) => a.name)).toEqual(["Arbetsmiljö", "Brandskydd", "Egenkontroll"]);

    // Kravlistorna: arbetsmiljön och livsmedelskontrollen är med från början. ISO 9001 är ett val.
    const all = complianceContent(c.row.pack).lists;
    expect(all.map((l) => l.key)).toEqual(["sam", "iso9001", "livsmedel"]);
    const lists = await withUnit(c.unitId, async () => loadLists(activeLists(all, await chosenLists()), await evidenceFor(c.row, { lang: "sv", warnDays: 30, pack: c.row.pack })));
    expect(lists.map((l) => l.list.key)).toEqual(["sam", "livsmedel"]);
    const food = lists[1]!;
    expect(food.rows).toHaveLength(17);
    const status = (key: string) => food.rows.find((r) => r.req.key === key)!.status;
    // Inget är inlagt än: temperaturerna och rengöringen saknar underlag, och det appen inte ser är inte bedömt.
    expect([status("livsmedel.temperatur"), status("livsmedel.rengoring"), status("livsmedel.skadedjur")]).toEqual(["review", "missing", "none"]);
  });
});

describe("loggarna i ett kök", () => {
  it("kyl, frys och varmhållning har regler: gränsen kan bli strängare men inte mildare, och underlaget följer mätvärdena", async () => {
    const c = await kitchen("Kok2");
    const kinds = logsContent(c.row.pack).kinds;
    const kind = (key: string) => kinds.find((k) => k.key === key);
    const check = (fields: Record<string, string>) => {
      const input = pointSchema.parse({ name: "Mätpunkt", every: "daily", ...fields });
      return strictProblem(kind(input.kind), input);
    };
    expect(check({ kind: "kyl", max: "8" })).toBeNull();
    expect(check({ kind: "kyl", max: "4" })).toBeNull();
    expect(check({ kind: "kyl", max: "9" })).toBe("errStrict");
    expect(check({ kind: "kyl" })).toBe("errStrict");
    expect(check({ kind: "frys", max: "-18" })).toBeNull();
    expect(check({ kind: "frys", max: "-20" })).toBeNull();
    expect(check({ kind: "frys", max: "-15" })).toBe("errStrict");
    expect(check({ kind: "varmhallning", min: "60" })).toBeNull();
    expect(check({ kind: "varmhallning", min: "55" })).toBe("errStrict");
    // En egen sort, eller en annan temperatur, har ingen regel.
    expect(check({ kind: "temperatur", max: "25" })).toBeNull();
    expect(check({ kind: "", max: "25" })).toBeNull();

    // Kylen loggas: kravet om temperaturer i livsmedelslistan får underlaget.
    const made = (await c.run((db) => createPoint(db, pointSchema.parse({ name: "Kylrum 1", kind: "kyl", measure: "°C", max: "8", every: "daily" })))) as { id: string };
    const point = (await withUnit(c.unitId, () => loadPoints())).find((p) => p.id === made.id)!;
    const temp = async () => (await withUnit(c.unitId, () => evidenceFor(c.row, { lang: "sv", warnDays: 30, pack: c.row.pack }))).get("logs.kept")!;
    expect((await temp()).status).toBe("review");
    await c.run((db) => addReading(db, c.by, point, { value: 5, handled: "", note: "" }, "app"));
    expect(await temp()).toMatchObject({ status: "ok", text: "Mätpunkter: 1. Alla är mätta i tid och inom gränserna." });
    await c.run((db) => addReading(db, c.by, point, { value: 11, handled: "Flyttade maten till en annan kyl", note: "" }, "app"));
    expect((await temp()).status).toBe("missing");
    const action = await withUnit(c.unitId, () => prisma.action.findFirstOrThrow({ where: { source: "logs", doneAt: null } }));
    expect(action.why).toBe(`11 °C den ${today}. Gränsen är högst 8 °C. Flyttade maten till en annan kyl.`);
    // Sist: åtgärden bockas av, så att den inte kommer med i andra testers påminnelser.
    await c.run((db) => addReading(db, c.by, point, { value: 6, handled: "", note: "" }, "app"));
    expect(await withUnit(c.unitId, () => prisma.action.count({ where: { source: "logs", doneAt: null } }))).toBe(0);
  });
});

describe("en kontroll som görs varje dag", () => {
  it("blir aldrig försenad, står inte i Året och påminner inte via e-post, men nästa gång är i morgon", async () => {
    const c = await kitchen("Kok3");
    const m = checkMessages.sv;
    const items = ["Temperaturen i kylar och frysar är loggad", "Händerna är tvättade och arbetskläderna rena"];
    const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);
    const [daily, weekly] = await c.run(async (db) => [
      await db.checklist.create({ data: { name: "Öppna köket", items, interval: "d1", nextAt: daysAgo(4) } }),
      await db.checklist.create({ data: { name: "Städning varje vecka", items, interval: "w1", nextAt: daysAgo(4) } }),
    ]);
    const rows = () => withUnit(c.unitId, () => checklistRows(30, m));
    const row = async (id: string) => (await rows()).find((r) => r.id === id)!;
    // Samma datum: den som görs varje vecka är försenad, den som görs varje dag ska göras i dag.
    expect((await row(daily!.id)).status).toMatchObject({ kind: "soon", label: "I dag" });
    expect((await row(weekly!.id)).status).toMatchObject({ kind: "late", label: "Försenad" });
    expect(counts(await rows())).toMatchObject({ all: 2, late: 1 });
    const hooks = HOOKS.checks!;
    expect((await hooks.todo!(c.ctx)).map((t) => t.title).join()).not.toContain("Öppna köket");
    expect(await hooks.badge!(c.ctx)).toMatchObject({ count: 1 });
    // Året och påminnelserna har bara den som görs varje vecka.
    expect((await hooks.scheduled!(c.ctx))!.items.map((i) => i.name)).toEqual(["Städning varje vecka"]);
    expect((await withUnit(c.unitId, () => dueItems({ company: c.row }, "sv"))).filter((d) => d.key.startsWith("checklist:")).map((d) => d.title)).toEqual(["Städning varje vecka"]);

    // När den är gjord är nästa gång i morgon.
    const results = items.map((text) => ({ text, result: "ok" as const, note: "" }));
    await c.run((db) => saveRun(db, { checklist: { id: daily!.id, name: daily!.name, interval: "d1", place: null }, results, photos: new Map(), note: "", by: { id: c.admin.id, name: c.admin.name }, source: "app", lang: "sv", receive: null }));
    const after = await withUnit(c.unitId, () => prisma.checklist.findUniqueOrThrow({ where: { id: daily!.id } }));
    expect(toIso(after.nextAt)).toBe(nextDate(today, "d1"));
    expect((await row(daily!.id)).status.label).toBe("I morgon");
    // Sist: den försenade görs, så att den inte kommer med i andra testers påminnelser.
    await c.run((db) => saveRun(db, { checklist: { id: weekly!.id, name: weekly!.name, interval: "w1", place: null }, results, photos: new Map(), note: "", by: { id: c.admin.id, name: c.admin.name }, source: "app", lang: "sv", receive: null }));
    expect(counts(await rows()).late).toBe(0);
  });
});
