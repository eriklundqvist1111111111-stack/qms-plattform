import { describe, expect, it } from "vitest";
import { MESSAGES } from "../i18n";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { addMonths, todayIso } from "../dates";
import { prisma } from "../db";
import { resetDemo } from "../demo";
import { newPlaceCode } from "../places";
import { unscoped, withUnit } from "../scope";
import { deliveriesContent } from "../../modules/deliveries/content-for";
import { QR_MAX_PER_10_MIN, readDelivery, SOURCE } from "../../modules/deliveries/rules";
import { counts, listSince, loadDeliveries, loadDelivery, loadPlaces, suggestions, takesDeliveries, tooManyQrDeliveries } from "../../modules/deliveries/store";
import { auditWords } from "../../modules/audit-words";
import { addDelivery, deliverySourceKey, removeDelivery, setPlaces, type DeliveryOpts } from "../../modules/deliveries/write";
import { seedModuleDemos } from "../../modules/demo";
import { evidenceFor, exportsFor, HOOKS, issueReceiver, linkedTo, moduleFacts, placeLinksFor, subjectsFor } from "../../modules/hook-registry";
import { MODULES } from "../../modules/registry";
import { setUpCompany } from "../../packs/setup";

// Leveranserna mot databasen: mottagningskontrollen, vad en anmärkning blir (ett ärende om leverantören, eller
// en åtgärd), platserna, kopplingen till leverantörerna, guiden, kravlistorna och revisionsmappen,
// ändringsloggen och spärren mellan enheter. Körs med `npm run test:db`. Företagen är riktiga och blir kvar.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const mail = (name: string) => `${name}-${stamp}@test.invalid`;
const today = todayIso();

async function company(name: string, pack: "kitchen" | "general" = "kitchen") {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Köket", name: "Anna", email: mail(name.toLowerCase()), pack });
  if (!made.ok) throw new Error(made.error);
  // I paketet Allmänt företag är leveranserna inte med från början: modulen slås på för sig.
  const row = await unscoped(() => (pack === "kitchen" ? prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }) : audited(actor, (db) => db.company.update({ where: { id: made.companyId }, data: { modules: { push: "deliveries" } } }))));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const content = deliveriesContent(row.pack);
  /** Det formuläret skickar: alla frågor besvarade med ja och allt mottaget, om inget annat sägs. */
  const input = (fields: Record<string, string>) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries({ supplier: "Mejeriet", outcome: "all", ...Object.fromEntries(content.checks.map((c) => [`c_${c.key}`, "yes"])), ...fields })) fd.set(k, v);
    const read = readDelivery(content, fd, "sv");
    if ("error" in read) throw new Error(read.error);
    return read.input;
  };
  const opts = (extra: Partial<DeliveryOpts> = {}): DeliveryOpts => ({ by: { id: admin.id, name: admin.name }, lang: "sv", source: "app", place: null, subject: null, receive: issueReceiver(row), ...extra });
  const receive = (fields: Record<string, string> = {}, extra: Partial<DeliveryOpts> = {}) => run((db) => addDelivery(db, input(fields), opts(extra)));
  const list = () => withUnit(made.unitId, () => loadDeliveries(listSince()));
  const actions = () => withUnit(made.unitId, () => prisma.action.findMany({ where: { source: SOURCE }, orderBy: { createdAt: "asc" } }));
  const reports = () => withUnit(made.unitId, () => prisma.report.findMany({ orderBy: { number: "asc" } }));
  const evidence = (company = row) => withUnit(made.unitId, () => evidenceFor(company, { lang: "sv", warnDays: 30, pack: company.pack }));
  // Sist i ett test: öppna åtgärder bockas av, så att de inte kommer med i andra testers påminnelser.
  const tidy = () => run((db) => db.action.updateMany({ where: { doneAt: null }, data: { doneAt: new Date() } }));
  return { ...made, row, admin, run, input, opts, receive, list, actions, reports, evidence, tidy };
}

describe("mottagningskontrollen", () => {
  it("en leverans utan anmärkning sparas som den är, och guiden och kravlistan ser att leveranserna kontrolleras", async () => {
    const c = await company("Lev1");
    expect(c.row.modules).toContain("deliveries");
    expect(await withUnit(c.unitId, () => moduleFacts(c.row))).not.toContain("deliveries.checked");
    expect((await c.evidence()).get("deliveries.checked")).toMatchObject({ status: "review", text: "Ingen leverans är kontrollerad än.", href: "/deliveries" });

    const done = await c.receive({ what: "Mjölk och ost", r_kyl: "4,5", r_frys: "-18" });
    expect(done).toMatchObject({ ok: true, issue: null });
    const d = (await withUnit(c.unitId, () => loadDelivery(done.id)))!;
    expect(d).toMatchObject({ supplierName: "Mejeriet", what: "Mjölk och ost", outcome: "all", ok: true, issue: null, by: "Anna", source: "app", subjectId: "" });
    expect(d.readings.map((r) => [r.label, r.value, r.max, r.ok])).toEqual([["Kylvaror", 4.5, 8, true], ["Frysvaror", -18, -15, true]]);
    expect(d.checks.map((x) => x.ok)).toEqual([true, true]);
    expect(await c.reports()).toEqual([]);
    expect(await c.actions()).toEqual([]);

    expect(await withUnit(c.unitId, () => moduleFacts(c.row))).toContain("deliveries.checked");
    expect((await c.evidence()).get("deliveries.checked")).toMatchObject({ status: "ok", text: "Leveranser kontrollerade de senaste 30 dagarna: 1. Med anmärkning: 0." });
    // En leverans som är äldre än trettio dagar räcker inte: då ser guiden och kravlistan att det har stannat av.
    await c.run((db) => db.delivery.updateMany({ data: { receivedAt: new Date(Date.now() - 40 * 86_400_000) } }));
    expect(await withUnit(c.unitId, () => counts(listSince()))).toEqual({ n: 0, bad: 0, any: true });
    expect(await withUnit(c.unitId, () => moduleFacts(c.row))).not.toContain("deliveries.checked");
    expect((await c.evidence()).get("deliveries.checked")).toMatchObject({ status: "review", text: "Ingen leverans är kontrollerad de senaste 30 dagarna." });
    // Är modulen avstängd finns inte underlaget.
    expect((await c.evidence({ ...c.row, modules: c.row.modules.filter((k) => k !== "deliveries") })).has("deliveries.checked")).toBe(false);
  });

  it("en anmärkning blir ett ärende hos avvikelserna, som gäller leverantören när den finns i registret", async () => {
    const c = await company("Lev2");
    const supplier = await c.run((db) => db.supplier.create({ data: { name: "Grossisten AB" } }));
    const register = (await withUnit(c.unitId, () => subjectsFor(c.row, "deliveries", "sv"))).find((g) => g.kind === "suppliers")!;
    expect(register.items).toEqual([{ id: supplier.id, name: "Grossisten AB" }]);
    const subject = { kind: "suppliers", id: supplier.id, name: supplier.name };

    const bad = await c.receive({ supplier: "Grossisten AB", what: "Kyckling", r_kyl: "11", c_forpackning: "no", outcome: "part", note: "Chauffören tog med sig kycklingen." }, { subject, source: "qr", by: { id: null, name: "Kim" } });
    expect(bad).toMatchObject({ ok: false, issue: { kind: "reports", label: "Ärende 1" } });
    const [report] = await c.reports();
    expect(report).toMatchObject({
      number: 1, kind: "deviation", source: "qr", reporterName: "Kim", subjectKind: "suppliers", subjectId: supplier.id, subjectName: "Grossisten AB",
      text: "Leverans från Grossisten AB: Kylvaror 11 °C (högst 8 °C). Var förpackningarna hela och rena? Nej. Skickade tillbaka en del. Det som kom: Kyckling. Chauffören tog med sig kycklingen.",
    });
    expect(bad.issue!.id).toBe(report!.id);
    expect(await c.actions()).toEqual([]);
    expect((await withUnit(c.unitId, () => loadDelivery(bad.id)))!).toMatchObject({ ok: false, outcome: "part", by: "Kim", source: "qr", subjectKind: "suppliers", subjectId: supplier.id, issue: { kind: "reports", id: report!.id, label: "Ärende 1" } });

    // En leverans i ordning från samma leverantör, och en från någon som inte finns i registret.
    await c.receive({ supplier: "Grossisten AB", r_frys: "-15" }, { subject });
    await c.receive({ supplier: "Bageriet", outcome: "none" });
    expect((await c.reports()).map((r) => [r.number, r.subjectId, r.text])).toEqual([[1, supplier.id, expect.any(String)], [2, "", "Leverans från Bageriet: Skickade tillbaka allt."]]);
    expect((await c.evidence()).get("deliveries.checked")).toMatchObject({ status: "ok", text: "Leveranser kontrollerade de senaste 30 dagarna: 3. Med anmärkning: 2." });

    // Leverantörens sida får leveranserna, med egna ord: med eller utan anmärkning.
    const linked = (await withUnit(c.unitId, () => linkedTo(c.row, "suppliers", "sv"))).find((l) => l.key === "deliveries")!;
    expect(linked).toMatchObject({ title: "Leveranser", words: { open: "Anmärkning", closed: "Utan anmärkning", line: "Leveranser: {n} det senaste året. Med anmärkning: {open}." } });
    expect(linked.rows.map((r) => [r.subjectId, r.open, r.detail, r.day])).toEqual([
      [supplier.id, false, "Frysvaror −15 °C", today],
      [supplier.id, true, "Kylvaror 11 °C (högst 8 °C). Var förpackningarna hela och rena? Nej. Skickade tillbaka en del", today],
    ]);
    expect(linked.rows[0]!.href).toMatch(/^\/deliveries\/[0-9a-f-]{36}$/);
    expect(linked.add.href(supplier.id)).toBe(`/deliveries/new?from=suppliers:${supplier.id}`);
    // Kopplingen finns bara när båda modulerna är på, och bara mot leverantörerna.
    expect((await withUnit(c.unitId, () => linkedTo({ ...c.row, modules: c.row.modules.filter((k) => k !== "deliveries") }, "suppliers", "sv"))).some((l) => l.key === "deliveries")).toBe(false);
    expect(await withUnit(c.unitId, () => HOOKS.deliveries!.linked!("equipment", "sv"))).toBeNull();
    // Förslagen i formuläret: de som har levererat förut, och sedan registret, utan dubbletter.
    await c.run((db) => db.supplier.create({ data: { name: "Åkes Fisk" } }));
    const names = (await withUnit(c.unitId, () => subjectsFor(c.row, "deliveries", "sv"))).find((g) => g.kind === "suppliers")!.items.map((i) => i.name);
    expect(await withUnit(c.unitId, () => suggestions(names))).toEqual(["Bageriet", "Grossisten AB", "Åkes Fisk"]);
    await c.tidy();
  });

  it("utan avvikelserna blir anmärkningen en åtgärd i handlingsplanen, som tas bort med leveransen om den är öppen", async () => {
    const c = await company("Lev3", "general");
    const off = { ...c.row, modules: c.row.modules.filter((k) => k !== "reports") };
    expect(issueReceiver(off)).toBeNull();
    const bad = await c.receive({ supplier: "Stålgrossisten", c_hel: "no" }, { receive: null });
    expect(bad).toMatchObject({ ok: false, issue: { kind: "action", label: "En åtgärd i handlingsplanen" } });
    expect(await c.reports()).toEqual([]);
    expect((await c.actions()).map((a) => [a.id, a.title, a.why, a.sourceKey, a.doneAt])).toEqual([[bad.issue!.id, "Leverans med anmärkning: Stålgrossisten", "Leverans från Stålgrossisten: Var godset helt och oskadat? Nej.", deliverySourceKey(bad.id), null]]);
    // Modulens eget innehåll har inga mätvärden: ett värde som skickas ändå sparas inte.
    expect((await withUnit(c.unitId, () => loadDelivery(bad.id)))!.readings).toEqual([]);

    // Lades leveransen in fel tas den bort, och den öppna åtgärden med den. En åtgärd som är klar ligger kvar.
    const other = await c.receive({ supplier: "Verktygsbolaget", outcome: "part" }, { receive: null });
    await c.run((db) => db.action.update({ where: { id: other.issue!.id }, data: { doneAt: new Date() } }));
    await c.run((db) => removeDelivery(db, bad.id));
    await c.run((db) => removeDelivery(db, other.id));
    await c.run((db) => removeDelivery(db, "finns-inte"));
    expect(await c.list()).toEqual([]);
    expect((await c.actions()).map((a) => a.id)).toEqual([other.issue!.id]);
    await c.tidy();
  });
});

describe("utan täckning", () => {
  it("samma leverans ur mobilens kö sparas bara en gång, med tiden då den togs emot, och blir bara ett ärende", async () => {
    const c = await company("Lev4");
    const then = new Date(Date.now() - 5 * 3_600_000);
    const extra = { source: "qr" as const, by: { id: null, name: "Kim" }, now: then, clientId: "3f2b8c1e-aaaa-bbbb-cccc-1234567890ab" };
    const first = await c.receive({ r_kyl: "12" }, extra);
    const again = await c.receive({ r_kyl: "12" }, extra);
    expect(again).toEqual(first);
    expect(first.issue).toMatchObject({ kind: "reports", label: "Ärende 1" });
    expect((await c.list()).map((d) => [d.id, d.receivedAt.getTime()])).toEqual([[first.id, then.getTime()]]);
    expect(await c.reports()).toHaveLength(1);
    // En annan enhet kan ha samma id från sin mobil.
    const other = await company("Lev5");
    expect((await other.receive({}, extra)).id).not.toBe(first.id);
    await c.tidy();
  });
});

describe("via platsens QR-kod", () => {
  it("leveranser tas emot på alla platser tills några väljs, och sidan har ett skydd", async () => {
    const c = await company("Lev6");
    const [koket, lagret, gammal] = await c.run(async (db) => [
      await db.place.create({ data: { name: "Köket", code: newPlaceCode() } }),
      await db.place.create({ data: { name: "Varumottagningen", code: newPlaceCode() } }),
      await db.place.create({ data: { name: "Gamla lagret", code: newPlaceCode(), active: false } }),
    ]);
    const links = async (p: { id: string; code: string }, row = c.row) => (await placeLinksFor({ id: p.id, code: p.code, unitId: c.unitId, company: row }, "sv")).map((l) => l.key);
    expect(await links(koket!)).toContain("deliveries");
    expect(await links(lagret!)).toContain("deliveries");
    expect(await links(koket!, { ...c.row, modules: c.row.modules.filter((k) => k !== "deliveries") })).not.toContain("deliveries");

    // En plats väljs: då visas länken bara där. En plats som inte används eller inte finns går inte att välja.
    await c.run((db) => setPlaces(db, [lagret!.id, gammal!.id, "finns-inte"]));
    expect((await withUnit(c.unitId, () => loadPlaces())).map((p) => [p.name, p.chosen])).toEqual([["Köket", false], ["Varumottagningen", true]]);
    expect([await links(koket!), await links(lagret!)].map((l) => l.includes("deliveries"))).toEqual([false, true]);
    expect([await withUnit(c.unitId, () => takesDeliveries(koket!.id)), await withUnit(c.unitId, () => takesDeliveries(lagret!.id))]).toEqual([false, true]);
    // Samma val en gång till sparar ingenting nytt i ändringsloggen.
    const logged = () => unscoped(() => prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "DeliveryPlace" } }));
    expect(await logged()).toBe(1);
    await c.run((db) => setPlaces(db, [lagret!.id]));
    expect(await logged()).toBe(1);
    // Inga valda: alla platser igen.
    await c.run((db) => setPlaces(db, []));
    expect(await logged()).toBe(2);
    expect(await links(koket!)).toContain("deliveries");

    const done = await c.receive({ r_kyl: "5" }, { source: "qr", by: { id: null, name: "Kim" }, place: { id: koket!.id, name: koket!.name } });
    expect((await withUnit(c.unitId, () => loadDelivery(done.id)))!).toMatchObject({ placeName: "Köket", by: "Kim", source: "qr" });

    // Skyddet: väldigt många leveranser via QR-koden på kort tid stoppas.
    expect(await withUnit(c.unitId, () => tooManyQrDeliveries())).toBe(false);
    await c.run(async (db) => {
      await db.delivery.createMany({ data: Array.from({ length: QR_MAX_PER_10_MIN - 1 }, () => ({ supplierName: "Mejeriet", outcome: "all", ok: true, source: "qr", doneByName: "Kim" })) });
    });
    expect(await withUnit(c.unitId, () => tooManyQrDeliveries())).toBe(true);
    expect(await withUnit(c.unitId, () => tooManyQrDeliveries(new Date(Date.now() + 11 * 60_000)))).toBe(false);
  });
});

describe("revisionsmappen, ändringsloggen och spärren", () => {
  it("leveranserna under perioden, läsbara rader i ändringsloggen, och en annan enhet ser ingenting", async () => {
    const c = await company("Lev7");
    const other = await company("Lev8");
    await c.receive({ r_kyl: "3" }, { now: new Date(Date.now() - 400 * 86_400_000) });
    const ok = await c.receive({ what: "Mjölk", r_kyl: "4" });
    const bad = await c.receive({ supplier: "Grossisten", r_frys: "-10", c_datum: "no", note: "Glassen var mjuk." }, { source: "qr", by: { id: null, name: "Kim" } });
    const files = await withUnit(c.unitId, () => exportsFor(c.row, { lang: "sv", from: addMonths(today, -1), to: today, warnDays: 30, pack: c.row.pack }));
    const file = files.find((f) => f.name === "Leveranser under perioden")!;
    expect(file.rows.map((r) => r.slice(1))).toEqual([
      ["Mejeriet", "Mjölk", "Kylvaror 4 °C", "Var förpackningarna hela och rena? Ja; Var datum och märkning i ordning? Ja", "Tog emot allt", "Utan anmärkning", null, null, "Anna", "Appen"],
      ["Grossisten", null, "Frysvaror −10 °C", "Var förpackningarna hela och rena? Ja; Var datum och märkning i ordning? Nej", "Tog emot allt", "Anmärkning", "Glassen var mjuk.", "Ärende 1", "Kim", "QR-koden"],
    ]);
    for (const r of file.rows) expect(r.length).toBe(file.columns.length);
    expect((await withUnit(c.unitId, () => exportsFor({ ...c.row, modules: c.row.modules.filter((k) => k !== "deliveries") }, { lang: "sv", from: today, to: today, warnDays: 30, pack: c.row.pack }))).some((f) => f.name === file.name)).toBe(false);

    // Ändringsloggen: en mening per leverans, med mätvärdena och svaren i klartext.
    await c.run((db) => removeDelivery(db, ok.id));
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "Delivery" }, orderBy: { seq: "asc" } }));
    const words = auditWords(MESSAGES.sv, "sv", c.row.pack);
    const texts = log.map((e) => describeEntry(e, words));
    expect(texts.map((t) => t.title)).toEqual(["Tog emot en leverans från Mejeriet", "Tog emot en leverans från Mejeriet", "Tog emot en leverans från Grossisten, med anmärkning", "Tog bort en leverans från Mejeriet"]);
    const fields = Object.fromEntries(texts[2]!.changes.map((x) => [x.field, x.to]));
    expect(fields).toMatchObject({ Mätvärden: "Frysvaror −10 °C", Kontroller: "Var förpackningarna hela och rena? Ja · Var datum och märkning i ordning? Nej", "Vad som gjordes": "Tog emot allt", Blev: "Ärende 1", Av: "Kim" });

    // Spärren: den andra enheten ser varken leveranserna eller ärendet, och kan inte ta bort något.
    expect(await other.list()).toEqual([]);
    expect(await withUnit(other.unitId, () => loadDelivery(bad.id))).toBeNull();
    await other.run((db) => removeDelivery(db, bad.id));
    expect((await c.list()).map((d) => d.id)).toEqual([bad.id]);
    expect(await other.reports()).toEqual([]);
    await c.tidy();
  });

  it("demon har sex leveranser till verkstaden, en med anmärkning som pekar på avvikelsen om leverantören, utan nya åtgärder eller ärenden", async () => {
    await resetDemo({ modules: MODULES.map((x) => x.key), pack: "general", seed: seedModuleDemos });
    const demo = await prisma.company.findFirstOrThrow({ where: { name: "Lindqvist Mekaniska", isDemo: true }, include: { units: true } });
    const unitId = demo.units[0]!.id;
    const list = await withUnit(unitId, () => loadDeliveries(listSince()));
    expect(list).toHaveLength(6);
    expect(await withUnit(unitId, () => prisma.action.count({ where: { source: SOURCE } }))).toBe(0);
    const bad = list.filter((d) => !d.ok);
    expect(bad.map((d) => [d.supplierName, d.outcome, d.by, d.source, d.checks.filter((x) => !x.ok).map((x) => x.key)])).toEqual([["Stålgrossisten Norr AB", "part", "Lena Holm", "app", ["ratt-vara"]]]);
    const report = await withUnit(unitId, () => prisma.report.findFirstOrThrow({ where: { id: bad[0]!.issue!.id } }));
    expect(report.text).toBe("Fel mått på en levererad plåt, 2 mm för kort.");
    expect(bad[0]!.issue).toMatchObject({ kind: "reports", label: `Ärende ${report.number}` });
    // Leveranserna från leverantören i registret räknas dit, och leveranser tas emot via QR-koden i Lagret.
    const supplier = await withUnit(unitId, () => prisma.supplier.findFirstOrThrow({ where: { name: "Stålgrossisten Norr AB" } }));
    expect(list.filter((d) => d.subjectId === supplier.id)).toHaveLength(3);
    expect((await withUnit(unitId, () => loadPlaces())).filter((p) => p.chosen).map((p) => p.name)).toEqual(["Lagret"]);
    expect((await withUnit(unitId, () => evidenceFor(demo, { lang: "sv", warnDays: 30, pack: demo.pack }))).get("deliveries.checked")).toMatchObject({ status: "ok", text: "Leveranser kontrollerade de senaste 30 dagarna: 6. Med anmärkning: 1." });
  });
});
