import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { addMonths, todayIso } from "../dates";
import { prisma } from "../db";
import { resetDemo } from "../demo";
import { MESSAGES } from "../i18n";
import { unscoped, withUnit } from "../scope";
import { auditWords } from "../../modules/audit-words";
import { crisisContent } from "../../modules/crisis/content-for";
import { contactSchema, MAX_CONTACTS, shownRoutines } from "../../modules/crisis/rules";
import { crisisState, loadCrisis } from "../../modules/crisis/store";
import { addContact, adoptPlan, removeContact, resetRoutine, saveRoutine } from "../../modules/crisis/write";
import { seedModuleDemos } from "../../modules/demo";
import { dueItems, evidenceFor, exportsFor, HOOKS, moduleFacts } from "../../modules/hook-registry";
import { MODULES } from "../../modules/registry";
import { setUpCompany } from "../../packs/setup";

// Krisplanen mot databasen: telefonlistan, enhetens egna steg, att planen fastställs och gås igenom varje
// år, kopplingen till översikten, menyn, Året, påminnelserna, guiden, kravlistorna och revisionsmappen,
// ändringsloggen och spärren mellan enheter. Körs med `npm run test:db`. Företagen är riktiga och blir kvar.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const mail = (name: string) => `${name}-${stamp}@test.invalid`;
const today = todayIso();

async function company(name: string, pack: "kitchen" | "general" = "general") {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Köket", name: "Anna", email: mail(name.toLowerCase()), pack });
  if (!made.ok) throw new Error(made.error);
  const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const by = { id: admin.id, name: admin.name };
  const contact = (label: string, phone: string) => run((db) => addContact(db, contactSchema.parse({ label, phone })));
  const load = () => withUnit(made.unitId, () => loadCrisis());
  const state = (day = today) => withUnit(made.unitId, () => crisisState(30, day));
  const ctx = { user: { unitId: made.unitId, id: admin.id }, lang: "sv" as const, now: new Date() } as Parameters<NonNullable<(typeof HOOKS)[string]["todo"]>>[0];
  const evidence = (company = row) => withUnit(made.unitId, () => evidenceFor(company, { lang: "sv", warnDays: 30, pack: company.pack }));
  const facts = () => withUnit(made.unitId, () => moduleFacts(row));
  return { ...made, row, admin, run, by, contact, load, state, ctx, evidence, facts };
}

describe("krisplanen", () => {
  it("är med från början, och kan inte fastställas utan ett eget nummer", async () => {
    const c = await company("Kris1");
    expect(c.row.modules).toContain("crisis");
    expect(await c.load()).toMatchObject({ contacts: [], adoptedAt: null, adoptedBy: "" });
    expect(await c.state()).toEqual({ kind: "never" });
    expect(await c.facts()).not.toContain("crisis.adopted");
    expect((await c.evidence()).get("crisis.plan")).toMatchObject({ status: "missing", text: "Krisplanen är inte fastställd.", href: "/crisis" });
    expect(await c.run((db) => adoptPlan(db, c.by))).toBe("contact");
    expect(await c.state()).toEqual({ kind: "never" });

    expect(await c.contact("Ägaren Maria", "070-174 06 12")).toBe("ok");
    expect(await c.contact("Fastighetsjouren", "031-390 06 40")).toBe("ok");
    expect((await c.load()).contacts.map((x) => [x.label, x.phone])).toEqual([["Ägaren Maria", "070-174 06 12"], ["Fastighetsjouren", "031-390 06 40"]]);
    expect(await c.run((db) => adoptPlan(db, c.by))).toBe("ok");
    expect(await c.state()).toMatchObject({ kind: "planned", adoptedAt: today, nextAt: addMonths(today, 12) });
    expect(await c.load()).toMatchObject({ adoptedBy: "Anna" });
    expect(await c.facts()).toContain("crisis.adopted");
    expect((await c.evidence()).get("crisis.plan")).toMatchObject({ status: "ok", text: expect.stringMatching(/^Krisplanen är fastställd .+, med rutiner: 3 och egna nummer: 2\.$/) });
    // Är modulen avstängd finns inte underlaget, och guiden får inget veta.
    const off = { ...c.row, modules: c.row.modules.filter((k) => k !== "crisis") };
    expect((await c.evidence(off)).has("crisis.plan")).toBe(false);
    expect(await withUnit(c.unitId, () => moduleFacts(off))).not.toContain("crisis.adopted");

    // Ett nummer tas bort. Telefonlistan har ett tak.
    const [first] = (await c.load()).contacts;
    await c.run((db) => removeContact(db, first!.id));
    expect((await c.load()).contacts.map((x) => x.label)).toEqual(["Fastighetsjouren"]);
    await c.run(async (db) => {
      await db.crisisContact.createMany({ data: Array.from({ length: MAX_CONTACTS - 1 }, (_, i) => ({ label: `Nummer ${i}`, phone: "112", sort: i + 5 })) });
    });
    expect(await c.contact("En till", "112")).toBe("full");
  });

  it("gås igenom varje år: syns i Året och i påminnelserna, och på översikten när det är försenat", async () => {
    const c = await company("Kris2");
    const hooks = HOOKS.crisis!;
    expect(await hooks.scheduled!(c.ctx)).toBeNull();
    expect(await withUnit(c.unitId, () => hooks.due!("sv"))).toEqual([]);
    await c.contact("Ägaren", "070-174 06 12");
    await c.run((db) => adoptPlan(db, c.by, new Date(Date.now() - 200 * 86_400_000)));
    const adopted = todayIso(new Date(Date.now() - 200 * 86_400_000));
    const next = addMonths(adopted, 12);
    expect(await hooks.scheduled!(c.ctx)).toEqual({ title: "Krisplan", items: [{ key: "crisis-review", name: "Gå igenom krisplanen med personalen", detail: "Varje år", owner: null, nextAt: next, href: "/crisis" }] });
    expect((await withUnit(c.unitId, () => dueItems({ company: c.row }, "sv"))).filter((d) => d.key === "crisis-review")).toEqual([{ key: "crisis-review", ownerId: null, title: "Gå igenom krisplanen med personalen", due: next, source: "Krisplan" }]);
    expect(await hooks.todo!(c.ctx)).toEqual([]);
    expect(await hooks.badge!(c.ctx)).toBeNull();

    // Mer än ett år sedan: översikten och menyn säger det, guiden ser det inte längre som klart, och underlaget ska ses över.
    await c.run((db) => db.crisisPlan.updateMany({ data: { adoptedAt: new Date(Date.now() - 400 * 86_400_000) } }));
    expect(await c.state()).toMatchObject({ kind: "late" });
    expect(await hooks.todo!(c.ctx)).toMatchObject([{ key: "crisis-review", title: "Gå igenom krisplanen", href: "/crisis", urgent: false }]);
    expect(await hooks.badge!(c.ctx)).toEqual({ count: 1, label: "ska gås igenom", hot: true });
    expect(await c.facts()).not.toContain("crisis.adopted");
    expect((await c.evidence()).get("crisis.plan")).toMatchObject({ status: "review" });
    // Den ansvariga har gått igenom planen igen: samma rad får ny dag, och allt är i ordning.
    expect(await c.run((db) => adoptPlan(db, c.by))).toBe("ok");
    expect(await withUnit(c.unitId, () => prisma.crisisPlan.count())).toBe(1);
    expect(await c.state()).toMatchObject({ kind: "planned", adoptedAt: today });
    expect(await hooks.todo!(c.ctx)).toEqual([]);
    expect(await c.facts()).toContain("crisis.adopted");
  });
});

describe("rutinerna", () => {
  it("köket har sju rutiner, enhetens egna steg gäller tills den går tillbaka till förslaget, och ändringsloggen går att läsa", async () => {
    const c = await company("Kris3", "kitchen");
    const content = crisisContent(c.row.pack);
    const shown = async () => shownRoutines(content, (await c.load()).saved, "sv");
    expect((await shown()).map((r) => [r.key, r.own])).toEqual([["brand", false], ["allergi", false], ["matforgiftning", false], ["hot-ran", false], ["strom", false], ["vatten", false], ["aterkallelse", false]]);
    await c.run((db) => saveRoutine(db, "hot-ran", ["Gå in på kontoret och lås", "Ring 112", "Ring Maria"]));
    expect((await shown()).find((r) => r.key === "hot-ran")).toMatchObject({ own: true, title: "Hot, våld eller rån", steps: ["Gå in på kontoret och lås", "Ring 112", "Ring Maria"] });
    // Samma steg en gång till sparas inte om.
    const logged = () => unscoped(() => prisma.auditLog.count({ where: { companyId: c.companyId, tableName: "CrisisRoutine" } }));
    expect(await logged()).toBe(1);
    await c.run((db) => saveRoutine(db, "hot-ran", ["Gå in på kontoret och lås", "Ring 112", "Ring Maria"]));
    expect(await logged()).toBe(1);
    await c.run((db) => saveRoutine(db, "hot-ran", ["Gå in på kontoret och lås", "Ring 112"]));
    expect(await logged()).toBe(2);
    await c.contact("Ägaren Maria", "070-174 06 12");
    await c.run((db) => adoptPlan(db, c.by));
    await c.run((db) => resetRoutine(db, "hot-ran"));
    expect((await shown()).find((r) => r.key === "hot-ran")).toMatchObject({ own: false });
    expect((await shown()).find((r) => r.key === "hot-ran")!.steps).toHaveLength(6);

    const words = auditWords(MESSAGES.sv, "sv", c.row.pack);
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: { in: ["CrisisRoutine", "CrisisContact", "CrisisPlan"] } }, orderBy: { seq: "asc" } }));
    expect(log.map((e) => describeEntry(e, words).title)).toEqual([
      "Skrev om rutinen Hot, våld eller rån i krisplanen", "Skrev om rutinen Hot, våld eller rån i krisplanen", "Lade till Ägaren Maria i krisplanens telefonlista", "Fastställde krisplanen",
      "Gick tillbaka till förslaget för rutinen Hot, våld eller rån i krisplanen",
    ]);
  });
});

describe("revisionsmappen och spärren", () => {
  it("rutinerna som de är i dag och telefonlistan, och en annan enhet ser ingenting", async () => {
    const c = await company("Kris4");
    const other = await company("Kris5");
    await c.contact("Ägaren Maria", "070-174 06 12");
    await c.run((db) => saveRoutine(db, "brand", ["Rädda", "Ring 112"]));
    await c.run((db) => adoptPlan(db, c.by));
    const files = await withUnit(c.unitId, () => exportsFor(c.row, { lang: "sv", from: today, to: today, warnDays: 30, pack: c.row.pack }));
    const file = (name: string) => files.find((f) => f.name === name)!;
    expect(file("Krisplan").rows.map((r) => [r[0], r[2]])).toEqual([["Det brinner", "Ändrad"], ["En allvarlig olycka eller akut sjukdom", "Förslag"], ["Hot eller våld", "Förslag"]]);
    expect(file("Krisplan").rows[0]![1]).toBe("1. Rädda\n2. Ring 112");
    expect(file("Krisplanens telefonlista").rows.slice(0, 2)).toEqual([["Ägaren Maria", "070-174 06 12", "Eget nummer"], ["SOS Alarm, när det är bråttom", "112", "Står alltid med"]]);
    expect(file("Krisplanens telefonlista").rows).toHaveLength(5);
    for (const f of [file("Krisplan"), file("Krisplanens telefonlista")]) for (const r of f.rows) expect(r.length, f.name).toBe(f.columns.length);
    expect((await withUnit(c.unitId, () => exportsFor({ ...c.row, modules: c.row.modules.filter((k) => k !== "crisis") }, { lang: "sv", from: today, to: today, warnDays: 30, pack: c.row.pack }))).some((f) => f.name === "Krisplan")).toBe(false);

    // Spärren: den andra enheten ser varken numren, stegen eller att planen är fastställd, och kan inte ta bort något.
    expect(await other.load()).toMatchObject({ contacts: [], adoptedAt: null });
    expect((await other.load()).saved.size).toBe(0);
    expect(await other.state()).toEqual({ kind: "never" });
    const [mine] = (await c.load()).contacts;
    await other.run((db) => removeContact(db, mine!.id));
    await other.run((db) => resetRoutine(db, "brand"));
    expect((await c.load()).contacts).toHaveLength(1);
    expect((await c.load()).saved.get("brand")).toBe("Rädda\nRing 112");
  });

  it("demon har en fastställd krisplan med tre nummer och en egen rutin för brand, och inget är försenat", async () => {
    await resetDemo({ modules: MODULES.map((x) => x.key), pack: "general", seed: seedModuleDemos });
    const demo = await prisma.company.findFirstOrThrow({ where: { name: "Lindqvist Mekaniska", isDemo: true }, include: { units: true } });
    const unitId = demo.units[0]!.id;
    const crisis = await withUnit(unitId, () => loadCrisis());
    expect(crisis.contacts.map((c) => c.label)).toEqual(["Anna Ek, ansvarig", "Fastighetsjouren", "Företagshälsovården"]);
    expect(crisis.adoptedBy).toBe("Anna Ek");
    expect(shownRoutines(crisisContent(demo.pack), crisis.saved, "sv").map((r) => [r.key, r.own])).toEqual([["brand", true], ["olycka", false], ["hot", false]]);
    expect(await withUnit(unitId, () => crisisState(30))).toMatchObject({ kind: "planned" });
    const admin = await withUnit(unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
    const ctx = { user: { unitId, id: admin.id }, lang: "sv" as const, now: new Date() } as Parameters<NonNullable<(typeof HOOKS)[string]["todo"]>>[0];
    expect(await HOOKS.crisis!.todo!(ctx)).toEqual([]);
    expect(await HOOKS.crisis!.badge!(ctx)).toBeNull();
    expect(await withUnit(unitId, () => prisma.action.count({ where: { source: "crisis" } }))).toBe(0);
  });
});
