import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { addMonths, todayIso } from "../dates";
import { prisma } from "../db";
import { MESSAGES } from "../i18n";
import { unscoped, withUnit } from "../scope";
import { hashToken } from "../tokens";
import { auditWords } from "../../modules/audit-words";
import { DEMO_MODULES } from "../../modules/demo";
import { excursionsContent } from "../../modules/excursions/content-for";
import { messages } from "../../modules/excursions/messages";
import { QR_MAX_PER_10_MIN } from "../../modules/excursions/rules";
import { counts, departView, loadExcursion, loadOngoing, loadOwnChecks, loadRecent, loadSites, readDeparture, tooManyQrStarts } from "../../modules/excursions/store";
import { removeExcursion, removeSite, returnExcursion, saveOwnChecks, saveSite, startExcursion, type Start } from "../../modules/excursions/write";
import { evidenceFor, exportsFor, HOOKS, moduleFacts, placeLinksFor } from "../../modules/hook-registry";
import { newPlaceCode } from "../places";
import { setUpCompany } from "../../packs/setup";

// Utflykterna mot databasen: utflyktsmålen, kontrollen före avfärd med förskolans egna punkter, räkningen vid
// hemkomst, mobilens nyckel bakom QR-koden, kopplingen till översikten, menyn, guiden, kravlistan och
// revisionsmappen, ändringsloggen och spärren mellan enheter. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const today = todayIso();
const m = messages.sv;

async function preschool(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Förskolan", name: "Rut", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "preschool" });
  if (!made.ok) throw new Error(made.error);
  const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const by = { id: admin.id, name: admin.name };
  const start = (fields: Partial<Start> = {}) => run((db) => startExcursion(db, { site: null, siteName: "Storskogen", children: 12, adults: 3, checks: ["Första hjälpen-väskan är med"], by, source: "app", ...fields }));
  const get = async (id: string) => (await withUnit(made.unitId, () => loadExcursion(id)))!;
  const ctx = (role = "ADMIN", now = new Date()) => ({ user: { unitId: made.unitId, id: admin.id, role }, lang: "sv" as const, now }) as Parameters<NonNullable<(typeof HOOKS)[string]["todo"]>>[0];
  const evidence = async (company = row) => (await withUnit(made.unitId, () => evidenceFor(company, { lang: "sv", warnDays: 30, pack: company.pack }))).get("excursions.routine");
  const content = excursionsContent(row.pack);
  return { ...made, row, admin, run, by, start, get, ctx, evidence, content };
}

function form(fields: Record<string, string | string[]>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  return f;
}

describe("utflyktsmålen och kontrollen före avfärd", () => {
  it("modulen är med från början i en förskola, men inte i demon, och guiden och kravlistan ser utflyktsmålen", async () => {
    const c = await preschool("Utfl1");
    expect(c.row.modules).toContain("excursions");
    expect(DEMO_MODULES).not.toContain("excursions");
    expect(await c.evidence()).toMatchObject({ status: "missing", text: "Inga utflyktsmål är inlagda.", href: "/excursions" });
    expect(await withUnit(c.unitId, () => moduleFacts(c.row))).not.toContain("excursions.sites");

    const lake = await c.run((db) => saveSite(db, null, { name: "Sjön", hazards: ["vatten", "uppsikt"], measures: "En vuxen står alltid vid bryggan." }));
    await c.run((db) => saveSite(db, null, { name: "Ängen", hazards: [], measures: "" }));
    if (lake === "gone") throw new Error("målet sparades inte");
    expect((await withUnit(c.unitId, () => loadSites())).map((s) => [s.name, s.hazards.length])).toEqual([["Sjön", 2], ["Ängen", 0]]);
    expect(await withUnit(c.unitId, () => moduleFacts(c.row))).toContain("excursions.sites");
    expect(await c.evidence()).toMatchObject({ status: "ok", text: "Utflyktsmål med risker genomgångna: 2. Utflykter det senaste året: 0, alla med kontroll före avfärd." });

    // Samma uppgifter en gång till sparas inte om. Ett mål som inte finns går inte att ändra.
    const logged = () => unscoped(() => prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "ExcursionSite" } }));
    const before = await logged();
    await c.run((db) => saveSite(db, lake.id, { name: "Sjön", hazards: ["vatten", "uppsikt"], measures: "En vuxen står alltid vid bryggan." }));
    expect(await logged()).toBe(before);
    expect(await c.run((db) => saveSite(db, "finns-inte", { name: "Annat", hazards: [], measures: "" }))).toBe("gone");

    // Förskolans egna punkter läggs sist i kontrollen. Formuläret visar målens risker med förslag.
    await c.run((db) => saveOwnChecks(db, ["Västarna är med"]));
    expect(await withUnit(c.unitId, () => loadOwnChecks())).toEqual(["Västarna är med"]);
    const view = await withUnit(c.unitId, () => departView(c.content, "sv"));
    expect(view.checks).toHaveLength(9);
    expect(view.checks.at(-1)).toEqual({ key: "egen-1", label: "Västarna är med" });
    expect(view.sites[0]).toMatchObject({ name: "Sjön", measures: "En vuxen står alltid vid bryggan." });
    expect(view.sites[0]!.hazards.map((h) => h.label)).toEqual(["Vatten nära (sjö, bäck, damm)", "Svårt att ha uppsikt (tät skog, stort område)"]);

    // Avfärden läses ur formuläret: punkterna och målet kommer från databasen, mobilen skickar bara vad som är bockat.
    const keys = view.checks.map((x) => x.key);
    const read = (fields: Record<string, string | string[]>) => withUnit(c.unitId, () => readDeparture(form(fields), c.content, "sv", m));
    expect(await read({ siteId: lake.id, children: "12", adults: "3", checks: keys.slice(0, 8) })).toEqual({ error: "Bocka av allt i listan innan ni går." });
    expect(await read({ siteId: "finns-inte", children: "12", adults: "3", checks: keys })).toEqual({ error: "Välj vart ni ska." });
    const ok = await read({ siteId: lake.id, siteName: "Något annat", children: "12", adults: "3", checks: keys });
    expect(ok).toMatchObject({ data: { site: { id: lake.id, name: "Sjön" }, siteName: "Sjön", children: 12, adults: 3 } });
    expect("data" in ok && ok.data.checks.at(-1)).toBe("Västarna är med");
    expect(await read({ siteName: "Biblioteket", children: "8", adults: "2", checks: keys })).toMatchObject({ data: { site: null, siteName: "Biblioteket" } });

    // Tas målet bort står utflykten dit kvar, med målets namn.
    const made = await c.start({ site: { id: lake.id, name: "Sjön" }, siteName: "Sjön" });
    await c.run((db) => removeSite(db, lake.id));
    expect(await c.get(made.id)).toMatchObject({ siteName: "Sjön", siteId: null });
    await c.run((db) => removeExcursion(db, made.id));
  });
});

describe("en utflykt", () => {
  it("pågår tills barnen är inräknade, och antalet måste stämma eller förklaras", async () => {
    const c = await preschool("Utfl2");
    await c.run((db) => saveSite(db, null, { name: "Storskogen", hazards: [], measures: "" }));
    const hooks = HOOKS.excursions!;
    expect(await hooks.todo!(c.ctx())).toEqual([]);
    expect(await hooks.badge!(c.ctx())).toBeNull();

    const made = await c.start();
    expect(await c.get(made.id)).toMatchObject({ siteName: "Storskogen", children: 12, adults: 3, leaderShown: "Rut", source: "app", overdue: false, returnedAt: null });
    expect(await hooks.todo!(c.ctx("STAFF"))).toEqual([{ key: `excursion-${made.id}`, title: "Utflykt pågår: Storskogen", text: "12 barn. Räkna in barnen när ni är tillbaka.", href: `/excursions/${made.id}`, urgent: false }]);
    expect(await hooks.badge!(c.ctx())).toEqual({ count: 1, label: "pågår", hot: false });
    // Den som bara läser kan inte räkna in barnen, och får ingen uppgift om det.
    expect(await hooks.todo!(c.ctx("READER"))).toEqual([]);

    // I morgon är utflykten inte avslutad: det brådskar, och kravlistan säger det.
    const tomorrow = new Date(Date.now() + 26 * 3_600_000);
    expect(await hooks.todo!(c.ctx("STAFF", tomorrow))).toMatchObject([{ title: "Utflykten till Storskogen är inte avslutad", urgent: true }]);
    expect(await hooks.badge!(c.ctx("ADMIN", tomorrow))).toEqual({ count: 1, label: "pågår", hot: true });
    expect((await withUnit(c.unitId, () => loadOngoing(tomorrow)))[0]).toMatchObject({ overdue: true });

    // Elva av tolv utan förklaring sparas inte. Med förklaring avslutas utflykten.
    const back = (returned: number, note = "") => c.run((db) => returnExcursion(db, { id: made.id }, { returned, note, byName: "Rut" }));
    expect(await back(11)).toEqual({ kind: "count", children: 12 });
    expect((await c.get(made.id)).returnedAt).toBeNull();
    expect(await back(11, "Barn A blev hämtat vid parken.")).toEqual({ kind: "ok", children: 12 });
    expect(await c.get(made.id)).toMatchObject({ returnedChildren: 11, note: "Barn A blev hämtat vid parken.", returnedByName: "Rut", overdue: false });
    expect(await back(12)).toEqual({ kind: "gone" });
    expect(await hooks.todo!(c.ctx())).toEqual([]);
    expect(await withUnit(c.unitId, () => loadOngoing())).toEqual([]);
    expect((await withUnit(c.unitId, () => loadRecent())).map((e) => [e.siteName, e.returnedChildren])).toEqual([["Storskogen", 11]]);

    // Stämmer antalet sparas ingen förklaring, även om något skrevs.
    const second = await c.start({ children: 8, adults: 2 });
    expect(await c.run((db) => returnExcursion(db, { id: second.id }, { returned: 8, note: "Allt gick bra.", byName: "Rut" }))).toEqual({ kind: "ok", children: 8 });
    expect(await c.get(second.id)).toMatchObject({ returnedChildren: 8, note: "" });
    expect(await withUnit(c.unitId, () => counts(new Date(Date.now() - 86_400_000)))).toEqual({ sites: 1, excursions: 2, ongoing: 0, overdue: 0 });
    expect(await c.evidence()).toMatchObject({ status: "ok", text: "Utflyktsmål med risker genomgångna: 1. Utflykter det senaste året: 2, alla med kontroll före avfärd." });

    // En utflykt som glömts sedan i går: kravlistan säger att barnen inte är inräknade.
    const old = await c.start({ now: new Date(Date.now() - 30 * 3_600_000) });
    expect(await c.evidence()).toMatchObject({ status: "review", text: "En utflykt är inte avslutad: barnen är inte inräknade." });
    await c.run((db) => removeExcursion(db, old.id));
    expect(await withUnit(c.unitId, () => loadExcursion(old.id))).toBeNull();
  });

  it("via QR-koden: mobilens nyckel startar en gång, och bara den kan räkna in barnen", async () => {
    const c = await preschool("Utfl3");
    const place = await c.run((db) => db.place.create({ data: { name: "Hallen", code: newPlaceCode() } }));
    const links = async (row = c.row) => (await placeLinksFor({ id: place.id, code: place.code, unitId: c.unitId, company: row }, "sv")).map((l) => [l.key, l.label]);
    expect(await links()).toContainEqual(["excursions", "Vi går på utflykt"]);
    expect((await links({ ...c.row, modules: c.row.modules.filter((k) => k !== "excursions") })).map((l) => l[0])).not.toContain("excursions");

    const key = "3f1c2b6e-8a55-4f0e-9d1c-7b2a6c0e4d11";
    const qr = { source: "qr" as const, by: { id: null, name: "Kim" }, phoneKeyHash: hashToken(key) };
    const first = await c.start(qr);
    // Skickas samma start en gång till (dubbeltryck) finns utflykten redan.
    expect(await c.start(qr)).toEqual(first);
    expect(await withUnit(c.unitId, () => loadOngoing())).toHaveLength(1);
    expect(await c.get(first.id)).toMatchObject({ leaderShown: "Kim", source: "qr" });
    // Nyckeln lämnas aldrig ut ur databasen, och står inte i ändringsloggen i klartext.
    expect(await c.get(first.id)).not.toHaveProperty("phoneKeyHash");
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "Excursion" } }));
    expect(JSON.stringify(log)).not.toContain(key);

    const back = (k: string, returned: number) => c.run((db) => returnExcursion(db, { phoneKeyHash: hashToken(k) }, { returned, note: "", byName: "Kim" }));
    expect(await back("en-helt-annan-nyckel-0123456789", 12)).toEqual({ kind: "gone" });
    expect(await back(key, 12)).toEqual({ kind: "ok", children: 12 });
    expect(await back(key, 12)).toEqual({ kind: "gone" });
    expect(await c.get(first.id)).toMatchObject({ returnedChildren: 12, returnedByName: "Kim" });

    expect(await withUnit(c.unitId, () => tooManyQrStarts())).toBe(false);
    await c.run(async (db) => {
      await db.excursion.createMany({ data: Array.from({ length: QR_MAX_PER_10_MIN }, () => ({ siteName: "Skräp", children: 1, adults: 1, source: "qr", returnedAt: new Date(), returnedChildren: 1 })) });
    });
    expect(await withUnit(c.unitId, () => tooManyQrStarts())).toBe(true);
    expect(await withUnit(c.unitId, () => tooManyQrStarts(new Date(Date.now() + 11 * 60_000)))).toBe(false);
  });
});

describe("revisionsmappen, ändringsloggen och spärren", () => {
  it("utflykterna och målen står i mappen, loggen säger vad som hände, och en annan enhet ser ingenting", async () => {
    const c = await preschool("Utfl4");
    const other = await preschool("Utfl5");
    const lake = await c.run((db) => saveSite(db, null, { name: "Sjön", hazards: ["vatten"], measures: "En vuxen vid bryggan." }));
    if (lake === "gone") throw new Error("målet sparades inte");
    await c.run((db) => saveSite(db, lake.id, { name: "Sjön", hazards: ["vatten", "fastingar"], measures: "En vuxen vid bryggan." }));
    await c.run((db) => saveOwnChecks(db, ["Västarna är med"]));
    const made = await c.start({ site: { id: lake.id, name: "Sjön" }, siteName: "Sjön", children: 9, adults: 2 });
    await c.run((db) => returnExcursion(db, { id: made.id }, { returned: 8, note: "Barn A blev hämtat.", byName: "Rut" }));

    const files = await withUnit(c.unitId, () => exportsFor(c.row, { lang: "sv", from: addMonths(today, -1), to: today, warnDays: 30, pack: c.row.pack }));
    const file = (name: string) => files.find((f) => f.name === name)!;
    expect(file("Utflykter").rows.map((r) => [r[1], r[2], r[3], r[4], r[7], r[8], r[9]])).toEqual([["Sjön", 9, 2, "4,5", 8, "Barn A blev hämtat.", "Rut"]]);
    expect(file("Utflyktsmål").rows).toEqual([["Sjön", "Vatten nära (sjö, bäck, damm); Fästingar", "En vuxen vid bryggan."]]);
    for (const f of [file("Utflykter"), file("Utflyktsmål")]) for (const r of f.rows) expect(r.length, f.name).toBe(f.columns.length);
    // Är modulen avstängd finns varken filerna eller underlaget.
    const off = { ...c.row, modules: c.row.modules.filter((k) => k !== "excursions") };
    expect((await withUnit(c.unitId, () => exportsFor(off, { lang: "sv", from: today, to: today, warnDays: 30, pack: off.pack }))).some((f) => f.name === "Utflykter")).toBe(false);
    expect(await c.evidence(off)).toBeUndefined();

    const words = auditWords(MESSAGES.sv, "sv", c.row.pack);
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: { in: ["Excursion", "ExcursionSite", "ExcursionSetup"] } }, orderBy: { seq: "asc" } }));
    const texts = log.map((e) => describeEntry(e, words));
    expect(texts.map((t) => t.title)).toEqual([
      "Lade till utflyktsmålet Sjön", "Ändrade utflyktsmålet Sjön", "Ändrade de egna punkterna i kontrollen före avfärd",
      "Gick på utflykt till Sjön med 9 barn", "Räknade in barnen efter utflykten till Sjön: 8 av 9",
    ]);
    expect(texts[1]!.changes).toEqual([{ field: "Risker", from: "Vatten nära (sjö, bäck, damm)", to: "Vatten nära (sjö, bäck, damm), Fästingar" }]);
    expect([...texts[4]!.changes].sort((a, b) => a.field.localeCompare(b.field, "sv"))).toEqual([{ field: "Förklaring", from: "–", to: "Barn A blev hämtat." }, { field: "Inräknade barn", from: "–", to: "8" }]);
    expect(JSON.stringify(texts)).not.toMatch(/phoneKey|siteId|leaderId/);

    // Spärren: den andra enheten ser varken målen eller utflykterna, och kan inte ändra något.
    expect(await withUnit(other.unitId, () => loadSites())).toEqual([]);
    expect(await withUnit(other.unitId, () => loadRecent())).toEqual([]);
    expect(await withUnit(other.unitId, () => loadExcursion(made.id))).toBeNull();
    const again = await c.start();
    expect(await other.run((db) => returnExcursion(db, { id: again.id }, { returned: 12, note: "", byName: "Annan" }))).toEqual({ kind: "gone" });
    expect(await other.run((db) => saveSite(db, lake.id, { name: "Kapad", hazards: [], measures: "" }))).toBe("gone");
    await other.run((db) => removeExcursion(db, again.id));
    await other.run((db) => removeSite(db, lake.id));
    expect(await withUnit(c.unitId, () => loadOngoing())).toHaveLength(1);
    expect(await withUnit(c.unitId, () => loadSites())).toHaveLength(1);
    await c.run((db) => removeExcursion(db, again.id));
  });
});
