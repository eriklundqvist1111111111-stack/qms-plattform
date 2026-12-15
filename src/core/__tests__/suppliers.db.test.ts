import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { addMonths, todayIso } from "../dates";
import { prisma } from "../db";
import { unscoped, withUnit } from "../scope";
import { dueItems, HOOKS, linkedTo, subjectsFor } from "../../modules/hook-registry";
import { createReport } from "../../modules/reports/report-write";
import { suppliersContent } from "../../modules/suppliers/content-for";
import { certSchema, reviewSchema, reviewSourceKey, SOURCE, supplierSchema } from "../../modules/suppliers/rules";
import { loadSuppliers } from "../../modules/suppliers/store";
import { addCert, createSupplier, removeCert, saveReview, setSupplierActive, updateCert, updateSupplier } from "../../modules/suppliers/write";
import { setUpCompany } from "../../packs/setup";

// Leverantörsregistret mot databasen: leverantörerna, intygen, bedömningarna, kopplingen till översikten,
// Året, guiden, påminnelserna och avvikelserna, och spärren mellan enheter.
// Körs med `npm run test:db`. Företagen är riktiga och blir kvar i testdatabasen.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const mail = (name: string) => `${name}-${stamp}@test.invalid`;
const today = todayIso();

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Verkstaden", name: "Anna", email: mail(name.toLowerCase()), pack: "general" });
  if (!made.ok) throw new Error(made.error);
  // Leverantörer är inte med från början i paketet: modulen slås på för sig.
  const row = await unscoped(() => audited(actor, (db) => db.company.update({ where: { id: made.companyId }, data: { modules: { push: "suppliers" } } })));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const by = { id: admin.id, name: admin.name, lang: "sv" as const };
  const hooks = HOOKS.suppliers!;
  const facts = () => withUnit(made.unitId, () => hooks.facts!());
  const load = () => withUnit(made.unitId, () => loadSuppliers(30));
  const supplier = async (supplierName: string, fields: Record<string, string> = {}) => ((await run((db) => createSupplier(db, supplierSchema.parse({ name: supplierName, ...fields })))) as { id: string }).id;
  const cert = async (supplierId: string, certName: string, expiresAt = "") => ((await run((db) => addCert(db, supplierId, certSchema.parse({ name: certName, expiresAt })))) as { id: string }).id;
  const review = (supplierId: string, fields: Record<string, unknown>) => run((db) => saveReview(db, by, supplierId, reviewSchema(suppliersContent(row.pack).review.map((p) => p.key), today).parse({ reviewedAt: today, verdict: "approved", ...fields })));
  const ctx = { user: { unitId: made.unitId, id: admin.id }, lang: "sv" as const, now: new Date() } as Parameters<NonNullable<(typeof HOOKS)[string]["todo"]>>[0];
  return { ...made, row, admin, by, run, hooks, facts, load, supplier, cert, review, ctx };
}

describe("leverantörerna och intygen", () => {
  it("namnet kan inte finnas två gånger, och det som inte ändras sparas inte om", async () => {
    const c = await company("Lev1");
    expect(c.row.modules).toContain("suppliers");
    const stal = await c.supplier("Stål AB", { supplies: "Stål och plåt", ownerId: c.admin.id });
    expect(await c.run((db) => createSupplier(db, supplierSchema.parse({ name: "STÅL AB" })))).toBe("used");
    expect(await c.run((db) => createSupplier(db, supplierSchema.parse({ name: "Lack AB", ownerId: "finns-inte" })))).toBe("user");
    const lack = await c.supplier("Lack AB");
    expect(await c.run((db) => updateSupplier(db, lack, supplierSchema.parse({ name: "Stål AB" })))).toBe("used");
    expect(await c.run((db) => updateSupplier(db, stal, supplierSchema.parse({ name: "Stål AB", supplies: "Stål och plåt", ownerId: c.admin.id })))).toBe("ok");
    expect(await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "Supplier" } })).toBe(2);
  });

  it("intygen får läget från slutdatumet, går att förnya, och ett nytt namn följer med till raderna", async () => {
    const c = await company("Lev2");
    const stal = await c.supplier("Stål AB");
    const iso = await c.cert(stal, "ISO 9001-certifikat", addMonths(today, -1));
    await c.cert(stal, "Avtal");
    await c.cert(stal, "Ansvarsförsäkring", addMonths(today, 6));
    let data = await c.load();
    expect(data.suppliers[0]!.certs.map((x) => [x.name, x.status.kind])).toEqual([["Ansvarsförsäkring", "valid"], ["Avtal", "open"], ["ISO 9001-certifikat", "expired"]]);
    expect(data.total).toEqual({ expired: 1, soon: 0, late: 0, never: 0 });

    // Förnyat: samma rad får ett nytt datum. Samma uppgifter en gång till ger ingen ny rad i ändringsloggen.
    const renewed = certSchema.parse({ name: "ISO 9001-certifikat", expiresAt: addMonths(today, 35), location: "Mappen Leverantörer" });
    expect(await c.run((db) => updateCert(db, iso, renewed))).toBe("ok");
    expect(await c.run((db) => updateCert(db, iso, renewed))).toBe("ok");
    expect(await prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "SupplierCert", rowId: iso } })).toBe(2);
    data = await c.load();
    expect(data.total.expired).toBe(0);

    await c.run((db) => updateSupplier(db, stal, supplierSchema.parse({ name: "Stålgrossisten AB" })));
    expect((await withUnit(c.unitId, () => prisma.supplierCert.findMany())).every((x) => x.supplierName === "Stålgrossisten AB")).toBe(true);
    await c.run((db) => removeCert(db, iso));
    expect((await c.load()).suppliers[0]!.certs).toHaveLength(2);
    // En leverantör som inte används får inga nya intyg.
    await c.run((db) => setSupplierActive(db, stal, false));
    expect(await c.run((db) => addCert(db, stal, certSchema.parse({ name: "Nytt avtal" })))).toBe("gone");
  });
});

describe("bedömningarna", () => {
  it("sparas en rad per gång, en åtgärd hamnar i handlingsplanen, och guiden ser när de viktiga är bedömda", async () => {
    const c = await company("Lev3");
    const stal = await c.supplier("Stål AB", { critical: "1" });
    const lack = await c.supplier("Lack AB", { critical: "1" });
    await c.supplier("Städ AB");
    expect((await c.load()).total).toMatchObject({ never: 2, late: 0 });
    expect(await c.facts()).toEqual([]);

    const first = (await c.review(stal, { verdict: "remarks", checks: ["tid", "kontakt"], comment: "Två leveranser med fel mått.", actionTitle: "Ta upp måtten med leverantören" })) as { id: string };
    const saved = await withUnit(c.unitId, () => prisma.supplierReview.findFirstOrThrow({ where: { id: first.id } }));
    expect(saved).toMatchObject({ supplierName: "Stål AB", verdict: "remarks", checks: ["tid", "kontakt"], doneById: c.admin.id, doneByName: "Anna" });
    const actions = await withUnit(c.unitId, () => prisma.action.findMany({ where: { source: SOURCE } }));
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ title: "Ta upp måtten med leverantören", why: "Från bedömningen av Stål AB (godkänd med anmärkning).", sourceKey: reviewSourceKey(first.id), responsibleId: c.admin.id, priority: 2 });
    // Den andra viktiga leverantören är inte bedömd än.
    expect(await c.facts()).toEqual([]);
    // Bedömd för precis ett år sedan: sista dagen räknas inte som försenad.
    await c.review(lack, { reviewedAt: addMonths(today, -12) });
    expect(await c.facts()).toEqual(["suppliers.reviewed"]);
    const data = await c.load();
    expect(data.suppliers.map((s) => [s.name, s.review.verdict, s.review.due])).toEqual([["Lack AB", "approved", "soon"], ["Stål AB", "remarks", "planned"], ["Städ AB", null, "none"]]); // Svensk bokstavsordning: å före ä.
    // En leverantör som inte används längre kan inte bedömas.
    await c.run((db) => setSupplierActive(db, lack, false));
    expect(await c.review(lack, {})).toBe("gone");
  });

  it("det som har gått ut och det som ska bedömas hamnar på översikten, i Året och i påminnelserna", async () => {
    const c = await company("Lev4");
    const stal = await c.supplier("Stål AB", { critical: "1", ownerId: c.admin.id });
    const lack = await c.supplier("Lack AB");
    expect(await c.hooks.todo!(c.ctx)).toEqual([]);
    expect(await c.hooks.badge!(c.ctx)).toBeNull();
    expect(await c.hooks.scheduled!(c.ctx)).toBeNull();

    await c.cert(stal, "ISO 9001-certifikat", addMonths(today, -2));
    await c.cert(lack, "Avtal", addMonths(today, 3));
    await c.cert(lack, "Ansvarsförsäkring");
    await c.review(stal, { reviewedAt: addMonths(today, -13) });
    // En övrig leverantör har inget datum att hålla, även om den är bedömd för länge sedan.
    await c.review(lack, { reviewedAt: addMonths(today, -30) });
    const todo = await c.hooks.todo!(c.ctx);
    expect(todo.map((t) => [t.title, t.href, t.urgent])).toEqual([["ISO 9001-certifikat från Stål AB har gått ut", `/suppliers/${stal}`, false], ["Dags att bedöma Stål AB", `/suppliers/${stal}`, false]]);
    expect(await c.hooks.badge!(c.ctx)).toEqual({ count: 2, label: "att se över", hot: true });
    const year = await c.hooks.scheduled!(c.ctx);
    expect(year!.items.map((i) => [i.name, i.nextAt, i.owner])).toEqual([["ISO 9001-certifikat: Stål AB", addMonths(today, -2), "Anna"], ["Bedömning: Stål AB", addMonths(today, -1), "Anna"], ["Avtal: Lack AB", addMonths(today, 3), null]]);
    const due = (await withUnit(c.unitId, () => dueItems({ company: c.row }, "sv"))).filter((d) => d.key.startsWith("suppliers:"));
    expect(due.map((d) => [d.title, d.ownerId, d.source])).toEqual([["ISO 9001-certifikat: Stål AB", c.admin.id, "Leverantörer"], ["Bedömning: Stål AB", c.admin.id, "Leverantörer"], ["Avtal: Lack AB", null, "Leverantörer"]]);

    // En ny bedömning och ett förnyat intyg: inget kvar att göra.
    await c.review(stal, {});
    const cert = await withUnit(c.unitId, () => prisma.supplierCert.findFirstOrThrow({ where: { supplierId: stal } }));
    await c.run((db) => updateCert(db, cert.id, certSchema.parse({ name: cert.name, expiresAt: addMonths(today, 34) })));
    expect(await c.hooks.todo!(c.ctx)).toEqual([]);
    // Den som inte används längre ger inga datum.
    await c.run((db) => setSupplierActive(db, lack, false));
    expect((await c.hooks.scheduled!(c.ctx))!.items.map((i) => i.name)).toEqual(["Bedömning: Stål AB", "ISO 9001-certifikat: Stål AB"]);
  });
});

describe("avvikelserna per leverantör", () => {
  it("en avvikelse kan gälla en leverantör, bara när båda modulerna är på", async () => {
    const c = await company("Lev5");
    const stal = await c.supplier("Stål AB");
    const lack = await c.supplier("Lack AB");
    await c.run((db) => setSupplierActive(db, lack, false));
    // Avvikelserna får veta vilka leverantörer som går att välja: bara de som används.
    const subjects = await withUnit(c.unitId, () => subjectsFor(c.row, "reports", "sv"));
    expect(subjects).toEqual([{ kind: "suppliers", label: "Leverantör", none: "Ingen leverantör", items: [{ id: stal, name: "Stål AB" }] }]);
    // Utan modulen Leverantörer finns inget att välja, och då visas inget fält.
    expect(await withUnit(c.unitId, () => subjectsFor({ ...c.row, modules: c.row.modules.filter((k) => k !== "suppliers") }, "reports", "sv"))).toEqual([]);
    // En modul erbjuder inte sig själv.
    expect(await withUnit(c.unitId, () => subjectsFor(c.row, "suppliers", "sv"))).toEqual([]);

    const report = (text: string, subject?: { kind: string; id: string; name: string }) => c.run((db) => createReport(db, { text, place: null, reporterName: "Anna", source: "app", photos: [], subject }));
    const one = await report("Fel mått på en levererad plåt.", { kind: "suppliers", id: stal, name: "Stål AB" });
    await report("Repor i lacken på en hel leverans.", { kind: "suppliers", id: lack, name: "Lack AB" });
    await report("Olja på golvet.");
    await c.run((db) => db.report.update({ where: { id: one.id }, data: { status: "DONE" } }));

    const linked = await withUnit(c.unitId, () => linkedTo(c.row, "suppliers", "sv"));
    expect(linked).toHaveLength(1);
    expect(linked[0]).toMatchObject({ key: "reports", title: "Avvikelser", empty: "Inga avvikelser än." });
    expect(linked[0]!.rows.map((r) => [r.subjectId, r.detail, r.open, r.day])).toEqual([[lack, "Repor i lacken på en hel leverans.", true, today], [stal, "Fel mått på en levererad plåt.", false, today]]);
    expect(linked[0]!.add.href(stal)).toBe(`/reports/new?subject=suppliers:${stal}`);
    // Utan modulen Avvikelser finns ingenting om leverantörerna.
    expect(await withUnit(c.unitId, () => linkedTo({ ...c.row, modules: ["suppliers"] }, "suppliers", "sv"))).toEqual([]);
    // Det ärendet gäller står i ändringsloggen med namnet.
    const log = await prisma.auditLog.findFirstOrThrow({ where: { companyId: c.companyId, tableName: "Report", rowId: one.id, operation: "INSERT" } });
    expect(log.newData).toMatchObject({ subjectKind: "suppliers", subjectId: stal, subjectName: "Stål AB" });
  });
});

describe("spärren", () => {
  it("leverantörerna hålls isär mellan enheter", async () => {
    const a = await company("Lev6");
    const b = await company("Lev6b");
    const stal = await a.supplier("Stål AB", { critical: "1" });
    const cert = await a.cert(stal, "Avtal", addMonths(today, -1));
    await a.review(stal, {});
    expect(await withUnit(b.unitId, async () => [await prisma.supplier.count(), await prisma.supplierCert.count(), await prisma.supplierReview.count()])).toEqual([0, 0, 0]);
    expect(await b.hooks.todo!(b.ctx)).toEqual([]);
    expect(await b.facts()).toEqual([]);
    expect((await withUnit(b.unitId, () => subjectsFor(b.row, "reports", "sv")))[0]!.items).toEqual([]);
    // Den andra enheten kan använda samma namn, och når inte den förstas rader.
    await b.supplier("Stål AB");
    expect(await b.run((db) => addCert(db, stal, certSchema.parse({ name: "Avtal" })))).toBe("gone");
    expect(await b.run((db) => updateCert(db, cert, certSchema.parse({ name: "Ändrat" })))).toBe("gone");
    expect(await b.review(stal, {})).toBe("gone");
    expect(await b.run((db) => updateSupplier(db, stal, supplierSchema.parse({ name: "Någon annan" })))).toBe("gone");
    expect(await b.run((db) => createSupplier(db, supplierSchema.parse({ name: "Lack AB", ownerId: a.admin.id })))).toBe("user");
    await b.run((db) => removeCert(db, cert));
    expect(await withUnit(a.unitId, () => prisma.supplierCert.count())).toBe(1);
  });
});
