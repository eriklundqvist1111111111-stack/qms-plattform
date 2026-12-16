import { describe, expect, it } from "vitest";
import { addMonths, todayIso } from "../dates";
import { prisma } from "../db";
import { DEMOS, demoEmail, demoForPack, demoOf, resetDemo } from "../demo";
import { findNames } from "../name-guard";
import { unscoped, withUnit } from "../scope";
import { DEMO_MODULES, seedModuleDemos } from "../../modules/demo";
import { KITCHEN_ACTIONS, seedKitchenDemo } from "../../modules/demo-kitchen";
import { PRESCHOOL_ACTIONS, seedPreschoolDemo } from "../../modules/demo-preschool";
import { evidenceFor, exportsFor, moduleFacts } from "../../modules/hook-registry";
import { seedDemoGuide } from "../../packs/demo";
import { packOf } from "../../packs/registry";

// Demoföretagen mot databasen (docs/demo.md): ett per branschpaket, med egna inloggningar. Varje demo
// återställs för sig, och kökets och förskolans exempel går att visa i revisionsmappen och kravlistorna.
// Körs med `npm run test:db`.
const today = todayIso();

async function reset(key: "kitchen" | "preschool") {
  await resetDemo({
    demo: key, modules: packOf(key).modules, actions: key === "kitchen" ? KITCHEN_ACTIONS : PRESCHOOL_ACTIONS,
    seed: async (db, ids) => {
      await (key === "kitchen" ? seedKitchenDemo : seedPreschoolDemo)(db, ids);
      await seedDemoGuide(db, ids, key);
    },
  });
  const company = await unscoped(() => prisma.company.findFirstOrThrow({ where: { name: demoOf(key).name, isDemo: true }, include: { units: true } }));
  return { company, unitId: company.units[0]!.id };
}

describe("demoföretagen", () => {
  it("det finns tre, ett per paket, med olika inloggningar för samma personer", () => {
    expect(DEMOS.map((d) => [d.key, d.pack, d.name])).toEqual([["general", "general", "Lindqvist Mekaniska"], ["kitchen", "kitchen", "Bistro Hamnen"], ["preschool", "preschool", "Förskolan Solrosen"]]);
    expect([demoEmail("admin"), demoEmail("admin", demoOf("kitchen")), demoEmail("reader", demoOf("preschool"))]).toEqual(["anna@demo.invalid", "anna@kok.demo.invalid", "rut@forskola.demo.invalid"]);
    // Ett okänt val ger verkstaden.
    expect([demoOf("hittepa").key, demoOf(null).key, demoForPack("documents").key, demoForPack("kitchen").key]).toEqual(["general", "general", "general", "kitchen"]);
  });

  it("varje demo återställs för sig: de andra ligger kvar", async () => {
    await resetDemo({ modules: DEMO_MODULES, pack: "general", seed: seedModuleDemos });
    const kitchen = await reset("kitchen");
    const preschool = await reset("preschool");
    const names = () => unscoped(async () => (await prisma.company.findMany({ where: { isDemo: true, name: { in: DEMOS.map((d) => d.name) } }, select: { name: true }, orderBy: { name: "asc" } })).map((c) => c.name));
    expect(await names()).toEqual(["Bistro Hamnen", "Förskolan Solrosen", "Lindqvist Mekaniska"]);
    // Köket återställs en gång till: det blir ett nytt företag, och förskolan är samma som förut.
    const again = await reset("kitchen");
    expect(again.company.id).not.toBe(kitchen.company.id);
    expect(await names()).toEqual(["Bistro Hamnen", "Förskolan Solrosen", "Lindqvist Mekaniska"]);
    expect((await unscoped(() => prisma.company.findFirstOrThrow({ where: { name: "Förskolan Solrosen", isDemo: true } }))).id).toBe(preschool.company.id);
    expect(await unscoped(() => prisma.account.count({ where: { email: { endsWith: "@kok.demo.invalid" } } }))).toBe(4);
  });

  it("köket har egenkontrollen igång: loggar, leveranser, allergener och en åtgärd som brådskar", async () => {
    const { company, unitId } = await reset("kitchen");
    expect(company.modules).toEqual(packOf("kitchen").modules);
    const n = await withUnit(unitId, async () => ({
      places: await prisma.place.count(), points: await prisma.logPoint.count(), readings: await prisma.logReading.count(), outside: await prisma.logReading.count({ where: { ok: false } }),
      deliveries: await prisma.delivery.count(), notOk: await prisma.delivery.count({ where: { ok: false } }), dishes: await prisma.dish.count(), suppliers: await prisma.supplier.count(),
      checklists: await prisma.checklist.count(), reports: await prisma.report.count(), actions: await prisma.action.count(), documents: await prisma.document.count(), staff: await prisma.staff.count(),
    }));
    expect(n).toEqual({ places: 3, points: 4, readings: 40, outside: 1, deliveries: 4, notOk: 1, dishes: 6, suppliers: 3, checklists: 5, reports: 3, actions: 6, documents: 4, staff: 5 });
    // Guiden är halvvägs, och revisionsmappen och kravlistorna går att visa.
    expect(await withUnit(unitId, () => prisma.guideAnswer.count())).toBeGreaterThan(5);
    const files = await withUnit(unitId, () => exportsFor(company, { lang: "sv", from: addMonths(today, -12), to: today, warnDays: 30, pack: company.pack }));
    for (const f of files) for (const r of f.rows) expect(r.length, f.name).toBe(f.columns.length);
    expect(files.map((f) => f.name)).toEqual(expect.arrayContaining(["Allergener", "Leveranser under perioden", "Loggar"]));
    expect((await withUnit(unitId, () => evidenceFor(company, { lang: "sv", warnDays: 30, pack: company.pack }))).size).toBeGreaterThan(10);
  });

  it("förskolan har sorterna, planen mot kränkande behandling och utflykterna, utan något barns namn", async () => {
    const { company, unitId } = await reset("preschool");
    expect(company.modules).toEqual(packOf("preschool").modules);
    const data = await withUnit(unitId, async () => ({
      reports: await prisma.report.findMany({ orderBy: { number: "asc" }, select: { kind: true, status: true, todoDone: true, text: true, cause: true, fix: true } }),
      cases: await prisma.abuseCase.findMany({ orderBy: { number: "asc" }, select: { number: true, serious: true, closedAt: true, text: true, handled: true } }),
      plan: await prisma.abusePlan.findFirstOrThrow(),
      sites: await prisma.excursionSite.findMany({ select: { measures: true } }),
      excursions: await prisma.excursion.findMany({ orderBy: { startedAt: "asc" }, select: { children: true, returnedChildren: true, note: true } }),
      actions: await prisma.action.findMany({ select: { title: true, why: true, doneComment: true } }),
      runs: await prisma.introRun.count(),
    }));
    expect(data.reports.map((r) => [r.kind, r.status, r.todoDone.length])).toEqual([["forskola-barnolycka", "DONE", 3], ["forskola-barnolycka", "ONGOING", 1], ["forskola-farligt", "NEW", 0]]);
    expect(data.cases.map((c) => [c.number, c.serious, c.closedAt !== null])).toEqual([[1, false, true], [2, true, false]]);
    expect(data.plan.adoptedAt).not.toBeNull();
    expect(data.excursions.map((e) => [e.children, e.returnedChildren])).toEqual([[14, 14], [11, 10]]);
    expect(data.runs).toBe(1);
    // Inga namn på barn i något som är skrivet: spärren hittar ingenting.
    const texts = [...data.reports.flatMap((r) => [r.text, r.cause, r.fix]), ...data.cases.flatMap((c) => [c.text, c.handled]), ...data.sites.map((s) => s.measures), ...data.excursions.map((e) => e.note), ...data.actions.flatMap((a) => [a.title, a.why ?? "", a.doneComment ?? ""])];
    for (const t of texts) expect(findNames(t ?? ""), t ?? "").toEqual([]);
    // Guiden ser planen, utflyktsmålen och introduktionen via QR-kod.
    expect(await withUnit(unitId, () => moduleFacts(company))).toEqual(expect.arrayContaining(["abuse.plan", "excursions.sites", "competence.qr", "crisis.adopted"]));
    const files = await withUnit(unitId, () => exportsFor(company, { lang: "sv", from: addMonths(today, -12), to: today, warnDays: 30, pack: company.pack }));
    for (const f of files) for (const r of f.rows) expect(r.length, f.name).toBe(f.columns.length);
    expect(files.map((f) => f.name)).toEqual(expect.arrayContaining(["Utflykter", "Plan mot kränkande behandling", "Introduktioner via QR-koden"]));
  });
});
