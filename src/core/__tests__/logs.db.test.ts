import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { addMonths, todayIso } from "../dates";
import { prisma } from "../db";
import { resetDemo } from "../demo";
import { newPlaceCode } from "../places";
import { unscoped, withUnit } from "../scope";
import { seedModuleDemos } from "../../modules/demo";
import { evidenceFor, exportsFor, HOOKS, placeLinksFor } from "../../modules/hook-registry";
import { pointSchema, pointSourceKey, QR_MAX_PER_10_MIN, SOURCE } from "../../modules/logs/rules";
import { loadPoint, loadPoints, openOut, tooManyQrReadings, totals } from "../../modules/logs/store";
import { addReading, addReadings, createPoint, removeReading, setPointActive, updatePoint } from "../../modules/logs/write";
import { MODULES } from "../../modules/registry";
import { setUpCompany } from "../../packs/setup";

// Loggarna mot databasen: mätpunkterna, mätvärdena, åtgärden när ett värde är utanför gränsen, kopplingen
// till översikten, menyn, platserna, kravlistorna och revisionsmappen, ändringsloggen och spärren mellan
// enheter. Körs med `npm run test:db`. Företagen är riktiga och blir kvar i testdatabasen.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const mail = (name: string) => `${name}-${stamp}@test.invalid`;
const today = todayIso();

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Köket", name: "Anna", email: mail(name.toLowerCase()), pack: "general" });
  if (!made.ok) throw new Error(made.error);
  // Loggar är inte med från början i paketet: modulen slås på för sig.
  const row = await unscoped(() => audited(actor, (db) => db.company.update({ where: { id: made.companyId }, data: { modules: { push: "logs" } } })));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const by = { id: admin.id, name: admin.name, lang: "sv" as const };
  const hooks = HOOKS.logs!;
  const point = async (pointName: string, fields: Record<string, string> = {}) => ((await run((db) => createPoint(db, pointSchema.parse({ name: pointName, measure: "°C", max: "8", every: "daily", ...fields })))) as { id: string }).id;
  const get = async (id: string) => (await withUnit(made.unitId, () => loadPoint(id)))!;
  const log = async (id: string, value: number, extra: { handled?: string; now?: Date; source?: "app" | "qr" } = {}) => {
    const p = (await get(id)).point;
    return run((db) => addReading(db, by, p, { value, handled: extra.handled ?? "", note: "" }, extra.source ?? "app", extra.now));
  };
  const actions = () => withUnit(made.unitId, () => prisma.action.findMany({ where: { source: SOURCE }, orderBy: { createdAt: "asc" } }));
  const ctx = { user: { unitId: made.unitId, id: admin.id }, lang: "sv" as const, now: new Date() } as Parameters<NonNullable<(typeof HOOKS)[string]["todo"]>>[0];
  const evidence = () => withUnit(made.unitId, () => evidenceFor(row, { lang: "sv", warnDays: 30, pack: row.pack }));
  // Sist i ett test: öppna åtgärder bockas av, så att de inte kommer med i andra testers påminnelser.
  const tidy = () => run((db) => db.action.updateMany({ where: { doneAt: null }, data: { doneAt: new Date() } }));
  return { ...made, row, admin, by, run, hooks, point, get, log, actions, ctx, evidence, tidy };
}

describe("mätpunkterna", () => {
  it("ett namn kan bara finnas en gång, och det som inte ändras sparas inte om", async () => {
    const c = await company("Logg1");
    expect(c.row.modules).toContain("logs");
    const id = await c.point("Kylrum 1");
    expect(await c.run((db) => createPoint(db, pointSchema.parse({ name: "kylrum 1", every: "daily" })))).toBe("used");
    expect(await c.run((db) => createPoint(db, pointSchema.parse({ name: "Kylrum 2", every: "daily", placeId: "finns-inte" })))).toBe("place");
    const logged = () => unscoped(() => prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "LogPoint" } }));
    expect(await logged()).toBe(1);
    const same = pointSchema.parse({ name: "Kylrum 1", measure: "°C", max: "8", every: "daily" });
    expect(await c.run((db) => updatePoint(db, id, same))).toBe("ok");
    expect(await logged()).toBe(1);
    expect(await c.run((db) => updatePoint(db, id, { ...same, max: 5 }))).toBe("ok");
    expect(await logged()).toBe(2);
    expect((await c.get(id)).point).toMatchObject({ name: "Kylrum 1", max: 5, min: null, every: "daily", state: "new", latest: null });
    expect(await c.run((db) => updatePoint(db, "finns-inte", same))).toBe("gone");
    // En mätpunkt som inte används räknas inte, men ligger kvar.
    await c.run((db) => setPointActive(db, id, false));
    expect(totals(await withUnit(c.unitId, () => loadPoints()))).toEqual({ points: 0, out: 0, due: 0 });
    expect(await withUnit(c.unitId, () => loadPoints(new Date(), { active: true }))).toEqual([]);
    expect((await c.get(id)).point.active).toBe(false);
  });
});

describe("mätvärdena", () => {
  it("utanför gränsen blir en åtgärd som brådskar, högst en per mätpunkt, och den bockas av när värdet är inom gränsen igen", async () => {
    const c = await company("Logg2");
    const id = await c.point("Kylrum 1");
    expect(await c.log(id, 4.5)).toMatchObject({ ok: true });
    expect(await c.actions()).toEqual([]);
    expect((await c.get(id)).point).toMatchObject({ state: "ok", latest: { value: 4.5, ok: true } });

    expect(await c.log(id, 9.5, { handled: "Mäter igen snart" })).toMatchObject({ ok: false });
    const [action] = await c.actions();
    expect(action).toMatchObject({ title: "Kontrollera Kylrum 1", sourceKey: pointSourceKey(id), priority: 1, doneAt: null });
    expect(action!.why).toBe(`9,5 °C den ${today}. Gränsen är högst 8 °C. Mäter igen snart.`);
    expect((await c.get(id)).point.state).toBe("out");
    expect((await c.get(id)).action).toMatchObject({ id: action!.id });
    // Ett värde till utanför gränsen ger ingen ny åtgärd.
    await c.log(id, 10, { handled: "Behöver ses över" });
    expect(await c.actions()).toHaveLength(1);
    expect([...(await withUnit(c.unitId, () => openOut())).keys()]).toEqual([id]);

    // Översikten och menyn: mätpunkten brådskar, med åtgärdens nyckel, så att åtgärden inte visas två gånger.
    const todo = await c.hooks.todo!(c.ctx);
    expect(todo).toEqual([{ key: action!.id, title: "Kylrum 1 är utanför gränsen", text: "10 °C. Gränsen är högst 8 °C.", href: `/logs/${id}`, urgent: true }]);
    expect(await c.hooks.badge!(c.ctx)).toMatchObject({ count: 1, hot: true });
    expect((await c.evidence()).get("logs.kept")).toMatchObject({ status: "missing", text: "Mätpunkter: 1. Utanför gränsen: 1." });

    // Inom gränsen igen: åtgärden bockas av, med värdet som kommentar.
    await c.log(id, 6);
    const [closed] = await c.actions();
    expect(closed!.doneAt).not.toBeNull();
    expect(closed).toMatchObject({ doneComment: "Nästa mätning var inom gränsen: 6 °C.", doneById: c.admin.id });
    expect(await c.hooks.todo!(c.ctx)).toEqual([]);
    expect(await c.hooks.badge!(c.ctx)).toBeNull();
    expect((await c.evidence()).get("logs.kept")).toMatchObject({ status: "ok", text: "Mätpunkter: 1. Alla är mätta i tid och inom gränserna." });
    // Nästa gång det är utanför blir det en ny åtgärd.
    await c.log(id, 12, { handled: "Rättade till det direkt" });
    expect((await c.actions()).filter((a) => !a.doneAt)).toHaveLength(1);
    expect(await c.actions()).toHaveLength(2);

    // Värdet sparas med gränsen det mättes mot: en ny gräns ändrar inte det som är loggat.
    await c.run((db) => updatePoint(db, id, pointSchema.parse({ name: "Kylrum 1", measure: "°C", max: "15", every: "daily" })));
    const history = (await c.get(id)).readings;
    expect(history.map((r) => [r.value, r.ok, r.max, r.handled])).toEqual([[12, false, 8, "Rättade till det direkt"], [6, true, 8, ""], [10, false, 8, "Behöver ses över"], [9.5, false, 8, "Mäter igen snart"], [4.5, true, 8, ""]]);
    expect(history[0]).toMatchObject({ pointName: "Kylrum 1", measure: "°C", source: "app", doneByName: c.admin.name });
    await c.tidy();
  });

  it("det som är dags att mäta syns på översikten utan att brådska, och i underlaget", async () => {
    const c = await company("Logg3");
    expect((await c.evidence()).get("logs.kept")).toMatchObject({ status: "review", text: "Inga mätpunkter är inlagda." });
    expect(await withUnit(c.unitId, () => c.hooks.facts!())).toEqual([]);
    const a = await c.point("Kylrum 1");
    await c.point("Frysen", { max: "-18", every: "weekly" });
    await c.point("Elmätaren", { max: "", every: "none" });
    expect(await withUnit(c.unitId, () => c.hooks.facts!())).toEqual(["logs.any"]);
    // Två är inte mätta än. Den som mäts vid behov är aldrig försenad.
    expect((await c.hooks.todo!(c.ctx)).map((t) => [t.title, t.urgent, t.href])).toEqual([["Mätvärden att logga: 2", false, "/logs/log"]]);
    expect((await c.evidence()).get("logs.kept")).toMatchObject({ status: "review", text: "Mätpunkter: 3. Inte mätta i tid: 2." });
    await c.log(a, 5);
    expect((await c.hooks.todo!(c.ctx)).map((t) => t.title)).toEqual(["Dags att mäta Frysen"]);
    // Gårdagens värde räcker inte i dag.
    const b = (await withUnit(c.unitId, () => loadPoints())).find((p) => p.name === "Frysen")!.id;
    await c.log(b, -20, { now: new Date(Date.now() - 8 * 86_400_000) });
    expect((await c.get(b)).point.state).toBe("due");
    await c.log(b, -19);
    expect(await c.hooks.todo!(c.ctx)).toEqual([]);
    expect(await c.hooks.badge!(c.ctx)).toBeNull();
  });

  it("står inte i ändringsloggen när de loggas, men när ett tas bort", async () => {
    const c = await company("Logg4");
    const id = await c.point("Kylrum 1");
    const logged = (table: string) => unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: table }, orderBy: { seq: "asc" } }));
    const res = await c.log(id, 4);
    await c.log(id, 5);
    expect(await logged("LogReading")).toEqual([]);
    await c.run((db) => removeReading(db, res.id));
    const rows = await logged("LogReading");
    expect(rows.map((r) => r.operation)).toEqual(["DELETE"]);
    expect(rows[0]!.oldData).toMatchObject({ value: 4, pointName: "Kylrum 1" });
    expect((await c.get(id)).readings.map((r) => r.value)).toEqual([5]);
    const audit = c.hooks.audit!({ tableName: "LogReading", operation: "DELETE", oldData: rows[0]!.oldData, newData: null } as Parameters<NonNullable<typeof c.hooks.audit>>[0], "sv");
    expect(audit?.title).toBe("Tog bort ett mätvärde från Kylrum 1");
    expect(audit?.show?.("value", 4)).toBe("4 °C");
  });
});

describe("utan täckning", () => {
  it("samma omgång ur mobilens kö sparas bara en gång, med tiden då värdet mättes", async () => {
    const c = await company("Logg8");
    const id = await c.point("Kylrum 1");
    const measured = new Date(Date.now() - 5 * 3_600_000);
    const sent = [{ pointId: id, value: 5, handled: "", note: "" }];
    const send = () => c.run((db) => addReadings(db, { id: null, name: "Kim", lang: "sv" }, sent, "qr", { now: measured, clientId: "3f2c1a9e-7b1d-4c2a-9f0e-1a2b3c4d5e6f" }));
    expect(await send()).toEqual({ saved: 1, out: 0 });
    // Svaret kom aldrig fram, så mobilen skickar en gång till: inget nytt sparas.
    expect(await send()).toEqual({ saved: 1, out: 0 });
    const history = (await c.get(id)).readings;
    expect(history).toHaveLength(1);
    expect(history[0]!.measuredAt.toISOString()).toBe(measured.toISOString());
    expect(history[0]).toMatchObject({ clientId: `3f2c1a9e-7b1d-4c2a-9f0e-1a2b3c4d5e6f:${id}`, source: "qr", doneByName: "Kim" });
    // En annan omgång med samma värde sparas som vanligt, och utan id sparas alltid.
    await c.run((db) => addReadings(db, { id: null, name: "Kim", lang: "sv" }, sent, "qr", { clientId: "aaaaaaaa-0000-4000-8000-000000000000" }));
    await c.run((db) => addReadings(db, c.by, sent, "app"));
    expect((await c.get(id)).readings).toHaveLength(3);
  });

  it("ett värde som kommer in i efterhand styr inte åtgärden när det redan finns ett nyare", async () => {
    const c = await company("Logg9");
    const id = await c.point("Kylrum 1");
    const hoursAgo = (n: number) => new Date(Date.now() - n * 3_600_000);
    // I dag är kylen kall. Sedan kommer gårdagens för varma värde in ur en mobil som saknade täckning.
    await c.log(id, 5);
    await c.log(id, 11, { handled: "Mäter igen snart", now: hoursAgo(20), source: "qr" });
    expect(await c.actions()).toEqual([]);
    const p = (await c.get(id)).point;
    expect(p).toMatchObject({ state: "ok", latest: { value: 5 } });
    // Tvärtom: kylen är för varm nu, och ett äldre värde inom gränsen kommer in. Åtgärden står kvar.
    await c.log(id, 12, { handled: "Mäter igen snart" });
    await c.log(id, 4, { now: hoursAgo(3), source: "qr" });
    expect((await c.actions()).filter((a) => !a.doneAt)).toHaveLength(1);
    expect((await c.get(id)).point.state).toBe("out");
    // Loggen står i den ordning värdena mättes.
    expect((await c.get(id)).readings.map((r) => r.value)).toEqual([12, 5, 4, 11]);
    await c.tidy();
  });
});

describe("via platsens QR-kod", () => {
  it("bara platsens mätpunkter tas emot, platsen visar länken när det finns något att logga, och sidan har ett skydd", async () => {
    const c = await company("Logg5");
    const [koket, lagret] = await c.run(async (db) => [await db.place.create({ data: { name: "Kök", code: newPlaceCode() } }), await db.place.create({ data: { name: "Lager", code: newPlaceCode() } })]);
    const links = async (p: { id: string; code: string }) => (await placeLinksFor({ id: p.id, code: p.code, unitId: c.unitId, company: c.row }, "sv")).map((l) => l.key);
    expect(await links(koket!)).not.toContain("logs");
    const kyl = await c.point("Kylrum 1", { placeId: koket!.id });
    const frys = await c.point("Frysen", { max: "-18", placeId: lagret!.id });
    const fri = await c.point("Elmätaren", { max: "" });
    expect(await links(koket!)).toContain("logs");
    expect((await withUnit(c.unitId, () => loadPoints(new Date(), { placeId: koket!.id, active: true }))).map((p) => p.name)).toEqual(["Kylrum 1"]);

    // Värden för mätpunkter på en annan plats, utan plats eller som inte finns sparas inte.
    const sent = [kyl, frys, fri, "finns-inte"].map((pointId) => ({ pointId, value: 4, handled: "Mäter igen snart", note: "" }));
    const done = await c.run((db) => addReadings(db, { id: null, name: "Kim", lang: "sv" }, sent, "qr", { placeId: koket!.id }));
    expect(done).toEqual({ saved: 1, out: 0 });
    expect((await c.get(kyl)).readings[0]).toMatchObject({ value: 4, source: "qr", doneById: null, doneByName: "Kim" });
    expect((await c.get(frys)).readings).toEqual([]);
    // I appen sparas alla som finns och används. Frysen är för varm vid 4 grader.
    expect(await c.run((db) => addReadings(db, c.by, sent, "app"))).toEqual({ saved: 3, out: 1 });

    // En mätpunkt som inte används tas inte emot, och platsen visar då inte länken.
    await c.run((db) => setPointActive(db, kyl, false));
    expect(await c.run((db) => addReadings(db, { id: null, name: "Kim", lang: "sv" }, sent, "qr", { placeId: koket!.id }))).toEqual({ saved: 0, out: 0 });
    expect(await links(koket!)).not.toContain("logs");

    // Skyddet: väldigt många värden via QR-koden på kort tid stoppas.
    expect(await withUnit(c.unitId, () => tooManyQrReadings())).toBe(false);
    const p = (await c.get(frys)).point;
    await c.run(async (db) => {
      await db.logReading.createMany({ data: Array.from({ length: QR_MAX_PER_10_MIN }, () => ({ pointId: p.id, pointName: p.name, value: -20, ok: true, source: "qr", doneByName: "Kim" })) });
    });
    expect(await withUnit(c.unitId, () => tooManyQrReadings())).toBe(true);
    expect(await withUnit(c.unitId, () => tooManyQrReadings(new Date(Date.now() + 11 * 60_000)))).toBe(false);
    await c.tidy();
  });
});

describe("revisionsmappen och spärren", () => {
  it("mätpunkterna som de är i dag och mätvärdena under perioden, och en annan enhet ser ingenting", async () => {
    const c = await company("Logg6");
    const other = await company("Logg7");
    const id = await c.point("Kylrum 1");
    await c.log(id, 3, { now: new Date(Date.now() - 400 * 86_400_000) });
    await c.log(id, 9, { handled: "Mäter igen snart", source: "qr" });
    const files = await withUnit(c.unitId, () => exportsFor(c.row, { lang: "sv", from: addMonths(today, -1), to: today, warnDays: 30, pack: c.row.pack }));
    const file = (name: string) => files.find((f) => f.name === name)!;
    expect(file("Loggar").rows).toEqual([["Kylrum 1", null, null, "Högst 8 °C", "Varje dag", "9 °C", expect.stringMatching(/^\d{4}-\d\d-\d\d \d\d:\d\d$/), "Utanför gränsen"]]);
    expect(file("Mätvärden under perioden").rows.map((r) => r.slice(1))).toEqual([["Kylrum 1", 9, "°C", "Högst 8 °C", "Utanför gränsen", "Mäter igen snart", null, c.admin.name, "Via QR-koden"]]);
    for (const f of [file("Loggar"), file("Mätvärden under perioden")]) for (const r of f.rows) expect(r.length, f.name).toBe(f.columns.length);

    // Spärren: den andra enheten ser varken mätpunkten, värdena eller åtgärden.
    expect(await withUnit(other.unitId, () => loadPoints())).toEqual([]);
    expect(await withUnit(other.unitId, () => loadPoint(id))).toBeNull();
    expect(await other.actions()).toEqual([]);
    expect(await other.run((db) => addReadings(db, other.by, [{ pointId: id, value: 4, handled: "", note: "" }], "app"))).toEqual({ saved: 0, out: 0 });
    expect((await other.evidence()).get("logs.kept")).toMatchObject({ status: "review" });
    // Är modulen avstängd finns varken underlaget eller filerna.
    const off = { ...c.row, modules: c.row.modules.filter((k) => k !== "logs") };
    expect((await withUnit(c.unitId, () => evidenceFor(off, { lang: "sv", warnDays: 30, pack: off.pack }))).has("logs.kept")).toBe(false);
    expect((await withUnit(c.unitId, () => exportsFor(off, { lang: "sv", from: today, to: today, warnDays: 30, pack: off.pack }))).some((f) => f.name === "Loggar")).toBe(false);
    await c.tidy();
  });

  it("demon har tre mätpunkter som är mätta i tid och inom gränserna, utan åtgärder och utan något på översikten", async () => {
    await resetDemo({ modules: MODULES.map((x) => x.key), pack: "general", seed: seedModuleDemos });
    const demo = await prisma.company.findFirstOrThrow({ where: { name: "Lindqvist Mekaniska", isDemo: true }, include: { units: true } });
    const unitId = demo.units[0]!.id;
    const points = await withUnit(unitId, () => loadPoints());
    expect(points.map((p) => [p.name, p.state, p.place?.name ?? null])).toEqual([["Luftfuktighet i lagret", "ok", "Lagret"], ["Temperatur i lagret", "ok", "Lagret"], ["Tryckluft, kompressorn", "ok", null]]);
    expect(await withUnit(unitId, () => prisma.action.count({ where: { source: SOURCE } }))).toBe(0);
    const admin = await withUnit(unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
    const ctx = { user: { unitId, id: admin.id }, lang: "sv" as const, now: new Date() } as Parameters<NonNullable<(typeof HOOKS)[string]["todo"]>>[0];
    expect(await HOOKS.logs!.todo!(ctx)).toEqual([]);
    expect(await HOOKS.logs!.badge!(ctx)).toBeNull();
    // I historiken finns ett värde utanför gränsen, som rättades till.
    const humid = (await withUnit(unitId, () => loadPoint(points[0]!.id)))!;
    expect(humid.readings.filter((r) => !r.ok).map((r) => [r.value, r.handled])).toEqual([[64, "Rättade till det direkt"]]);
  });
});
