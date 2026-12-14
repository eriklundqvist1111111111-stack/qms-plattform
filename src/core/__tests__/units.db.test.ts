import { Prisma } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addPerson, createCompany, unitsFor, userForLogin } from "../accounts";
import { audited, type Actor } from "../audit";
import { auditPage } from "../audit-store";
import type { AuditWords } from "../audit-text";
import { prisma } from "../db";
import { resetDemo } from "../demo";
import { MESSAGES } from "../i18n";
import { createInvitation, findInvitation } from "../invitations";
import { ScopeError, unscoped, withUnit } from "../scope";
import { themeOf } from "../theme";
import { seedModuleDemos } from "../../modules/demo";
import { hooks } from "../../modules/documents/hooks";
import { messages } from "../../modules/documents/messages";
import type { ImportRow } from "../../modules/documents/import";
import { planImport, saveImport } from "../../modules/documents/import-store";
import { counts, registerRows } from "../../modules/documents/store";
import { messages as yearMessages } from "../../modules/year/messages";
import { activityRows, counts as yearCounts } from "../../modules/year/store";

// Spärren mellan enheter och företag, mot en riktig databas. Körs med `npm run test:db`.
const actor: Actor = { id: null, name: "Test", email: null };
const stamp = Date.now();
let a = { companyId: "", unitId: "" };
let a2 = "";
let b = { companyId: "", unitId: "" };

const add = (unitId: string, title: string) => withUnit(unitId, () => audited(actor, (db) => db.action.create({ data: { title } })));

beforeAll(async () => {
  // Demoföretag, så att testerna kan städa efter sig (ett riktigt företag kan inte tas bort).
  const first = await createCompany(actor, `Scope A ${stamp}`, "Enhet A1", { isDemo: true });
  a = { companyId: first.company.id, unitId: first.unit.id };
  a2 = (await audited(actor, (db) => db.unit.create({ data: { name: "Enhet A2", companyId: a.companyId } }))).id;
  const second = await createCompany(actor, `Scope B ${stamp}`, "Enhet B1", { isDemo: true });
  b = { companyId: second.company.id, unitId: second.unit.id };
  await add(a.unitId, "A1:s åtgärd");
  await add(a2, "A2:s åtgärd");
  await add(b.unitId, "B1:s åtgärd");
});

afterAll(async () => {
  await audited(actor, (db) => db.company.deleteMany({ where: { id: { in: [a.companyId, b.companyId] } } }));
  await prisma.$disconnect();
});

describe("spärren mellan enheter", () => {
  it("en enhet ser bara sina egna rader", async () => {
    expect((await withUnit(a.unitId, () => prisma.action.findMany())).map((x) => x.title)).toEqual(["A1:s åtgärd"]);
    expect((await withUnit(a2, () => prisma.action.findMany())).map((x) => x.title)).toEqual(["A2:s åtgärd"]);
    expect(await withUnit(b.unitId, () => prisma.action.count())).toBe(1);
  });

  it("en enhet kan inte läsa, ändra eller ta bort en annan enhets rad, inte ens med radens id", async () => {
    const other = (await withUnit(b.unitId, () => prisma.action.findFirstOrThrow())).id;
    expect(await withUnit(a.unitId, () => prisma.action.findUnique({ where: { id: other } }))).toBeNull();
    const changed = await withUnit(a.unitId, () => audited(actor, (db) => db.action.updateMany({ where: { id: other }, data: { title: "Kapad" } })));
    expect(changed.count).toBe(0);
    const removed = await withUnit(a.unitId, () => audited(actor, (db) => db.action.deleteMany({ where: { id: other } })));
    expect(removed.count).toBe(0);
    expect((await withUnit(b.unitId, () => prisma.action.findFirstOrThrow())).title).toBe("B1:s åtgärd");
  });

  it("spärren gäller också inuti en ändring (transaktionen)", async () => {
    const seen = await withUnit(a.unitId, () => audited(actor, (db) => db.action.findMany()));
    expect(seen.map((x) => x.title)).toEqual(["A1:s åtgärd"]);
  });

  it("utan enhet stoppas anropet, och utan enhet går det bara att läsa", async () => {
    // Utanför en förfrågan finns ingen inloggning att hämta enheten från: anropet stoppas.
    await expect(prisma.action.findMany()).rejects.toThrow();
    expect(await unscoped(() => prisma.action.count({ where: { unitId: { in: [a.unitId, a2, b.unitId] } } }))).toBe(3);
    await expect(unscoped(() => prisma.action.create({ data: { title: "Utan enhet" } }))).rejects.toThrow(ScopeError);
  });

  it("koden kan inte välja en annan enhet för en ny rad eller flytta en rad", async () => {
    await expect(withUnit(a.unitId, () => audited(actor, (db) => db.action.create({ data: { title: "Fel enhet", unitId: b.unitId } })))).rejects.toThrow(ScopeError);
    const own = (await withUnit(a.unitId, () => prisma.action.findFirstOrThrow())).id;
    await expect(withUnit(a.unitId, () => audited(actor, (db) => db.action.updateMany({ where: { id: own }, data: { unitId: b.unitId } })))).rejects.toThrow(ScopeError);
  });
});

describe("personer och inbjudningar", () => {
  const kim = `kim-${stamp}@test.invalid`;
  let kimA1 = "";

  it("en ny person får en inloggning utan lösenord och en roll på enheten", async () => {
    const added = await addPerson(actor, a.unitId, { name: "Kim Ek", email: ` ${kim.toUpperCase()} `, role: "ADMIN" });
    expect(added).toMatchObject({ ok: true, needsPassword: true });
    if (added.ok) kimA1 = added.userId;
    expect(await unitsFor((await prisma.account.findUniqueOrThrow({ where: { email: kim } })).id)).toMatchObject([{ unitId: a.unitId, role: "ADMIN" }]);
  });

  it("samma e-post kan få en roll på en annan enhet i samma företag, men inte två på samma", async () => {
    expect(await addPerson(actor, a.unitId, { name: "Kim Ek", email: kim, role: "STAFF" })).toEqual({ ok: false, error: "already-here" });
    expect(await addPerson(actor, a2, { name: "Kim Ek", email: kim, role: "READER" })).toMatchObject({ ok: true, needsPassword: true });
    const account = await prisma.account.findUniqueOrThrow({ where: { email: kim } });
    expect((await unitsFor(account.id)).map((u) => u.unitName)).toEqual(["Enhet A1", "Enhet A2"]);
  });

  it("e-posten kan inte användas av ett annat företag", async () => {
    expect(await addPerson(actor, b.unitId, { name: "Kim Ek", email: kim, role: "STAFF" })).toEqual({ ok: false, error: "email-used" });
  });

  it("inbjudan: bara hashen sparas, en ny länk ersätter den gamla, och den slutar gälla", async () => {
    const first = await withUnit(a.unitId, () => audited(actor, (db) => createInvitation(db, kimA1)));
    const second = await withUnit(a.unitId, () => audited(actor, (db) => createInvitation(db, kimA1)));
    expect(await findInvitation(first)).toBeNull();
    const inv = await findInvitation(second);
    expect(inv?.user.name).toBe("Kim Ek");
    expect(inv?.unit.name).toBe("Enhet A1");
    const stored = await withUnit(a.unitId, () => prisma.invitation.findMany({ where: { userId: kimA1 } }));
    expect(stored).toHaveLength(1);
    expect(stored[0]!.tokenHash).not.toBe(second);
    expect(await findInvitation(second, new Date(Date.now() + 8 * 86_400_000))).toBeNull();
    expect(await findInvitation("fel-nyckel")).toBeNull();
  });

  it("en avstängd person kan inte logga in på den enheten", async () => {
    const account = await prisma.account.findUniqueOrThrow({ where: { email: kim } });
    await withUnit(a.unitId, () => audited(actor, (db) => db.user.updateMany({ where: { id: kimA1 }, data: { active: false } })));
    expect((await unitsFor(account.id)).map((u) => u.unitName)).toEqual(["Enhet A2"]);
    await withUnit(a2, () => audited(actor, (db) => db.user.updateMany({ where: { accountId: account.id }, data: { active: false } })));
    expect(await userForLogin(account.id)).toBeNull();
  });
});

describe("ändringsloggen per enhet", () => {
  const m = MESSAGES.sv;
  const words: AuditWords = { m: m.audit, roles: m.roles, languages: { SV: "Svenska", EN: "English" }, onOff: { on: "På", off: "Av" }, moduleName: (k) => k };

  it("en enhet ser sina egna rader och företagets, aldrig en annan enhets eller ett annat företags", async () => {
    const titles = (await auditPage(a, 1, words)).rows.map((r) => r.title);
    expect(titles).toContain('Lade till åtgärden "A1:s åtgärd"');
    expect(titles).toContain(`Skapade företaget Scope A ${stamp}`);
    expect(titles.join("\n")).not.toContain("A2:s åtgärd");
    expect(titles.join("\n")).not.toContain("B1:s åtgärd");
    expect(titles.join("\n")).not.toContain("Scope B");
    const whole = (await auditPage(a, 1, words)).rows.filter((r) => r.wholeCompany).map((r) => r.title);
    expect(whole).toContain(`Skapade företaget Scope A ${stamp}`);
  });
});

describe("demon", () => {
  it("återställs utan att röra andra företag, med modulernas exempel", async () => {
    const reset = () => resetDemo({ modules: ["documents", "year"], seed: seedModuleDemos });
    await reset();
    const first = await prisma.company.findFirstOrThrow({ where: { name: "Lindqvist Mekaniska", isDemo: true }, include: { units: true } });
    const unitId = first.units[0]!.id;
    await withUnit(unitId, () => audited(actor, (db) => db.action.create({ data: { title: "Ska försvinna" } })));
    await reset();
    const again = await prisma.company.findMany({ where: { name: "Lindqvist Mekaniska", isDemo: true }, include: { units: true } });
    expect(again).toHaveLength(1);
    expect(again[0]!.id).not.toBe(first.id);
    const newUnit = again[0]!.units[0]!.id;
    expect(await withUnit(newUnit, () => prisma.action.count())).toBe(8);
    expect(await withUnit(newUnit, () => prisma.action.count({ where: { title: "Ska försvinna" } }))).toBe(0);
    expect(await withUnit(newUnit, () => prisma.user.count())).toBe(4);
    expect(again[0]!.modules).toEqual(["documents", "year"]);
    // Dokumenten: sex stycken, ett med en ersatt version, och två försenade för granskning.
    expect(await withUnit(newUnit, () => prisma.document.count())).toBe(6);
    expect(await withUnit(newUnit, () => prisma.documentVersion.count())).toBe(7);
    const rows = await withUnit(newUnit, () => registerRows(30, messages.sv));
    expect(counts(rows)).toEqual({ all: 6, late: 2, soon: 1, planned: 3 });
    expect(rows.map((r) => r.code).slice(0, 3)).toEqual(["RUT-012", "RUT-004", "INS-031"]);
    // Året: fem aktiviteter, en försenad och en snart, och historik på dem som har gjorts förut.
    const activities = await withUnit(newUnit, () => activityRows(30, yearMessages.sv));
    expect(yearCounts(activities)).toEqual({ all: 5, late: 1, soon: 1, planned: 3 });
    expect(activities.map((r) => r.name).slice(0, 2)).toEqual(["Skyddsrond", "Kontroll av brandskyddet"]);
    expect(await withUnit(newUnit, () => prisma.activityCompletion.count())).toBe(4);
    // Kontroller: tre checklistor och ett protokoll, ingen försenad och ingen brist inlagd.
    expect(await withUnit(newUnit, () => prisma.checklist.count())).toBe(3);
    expect(await withUnit(newUnit, () => prisma.checkRun.count())).toBe(1);
    expect(await withUnit(newUnit, () => prisma.checklist.count({ where: { nextAt: { lt: new Date() } } }))).toBe(0);
    // Avvikelser: tre platser och sex ärenden, två av dem nya och ett en kundreklamation.
    expect(await withUnit(newUnit, () => prisma.place.count())).toBe(3);
    expect(await withUnit(newUnit, () => prisma.report.groupBy({ by: ["status"], _count: { _all: true }, orderBy: { status: "asc" } }))).toEqual([
      { status: "NEW", _count: { _all: 2 } }, { status: "ONGOING", _count: { _all: 2 } }, { status: "VERIFY", _count: { _all: 1 } }, { status: "DONE", _count: { _all: 1 } },
    ]);
    // Den gamla demons logg är borta, och testföretagen finns kvar.
    expect(await prisma.auditLog.count({ where: { companyId: first.id } })).toBe(0);
    expect(await prisma.company.count({ where: { id: { in: [a.companyId, b.companyId] } } })).toBe(2);
  });

  it("dokumenten hålls isär mellan enheter, som allt annat", async () => {
    const demo = await prisma.company.findFirstOrThrow({ where: { name: "Lindqvist Mekaniska", isDemo: true }, include: { units: true } });
    expect(await withUnit(a.unitId, () => prisma.document.count())).toBe(0);
    expect(await withUnit(a.unitId, () => registerRows(30, messages.sv))).toEqual([]);
    const other = (await withUnit(demo.units[0]!.id, () => prisma.document.findFirstOrThrow())).id;
    expect(await withUnit(a.unitId, () => prisma.document.findFirst({ where: { id: other } }))).toBeNull();
    // Samma ID-nummer får finnas på två enheter, men inte två gånger på samma.
    const make = (unitId: string) =>
      withUnit(unitId, () =>
        audited(actor, async (db) => {
          await hooks.onEnable!(db, "sv");
          const area = await db.documentArea.findFirstOrThrow();
          const type = await db.documentType.findFirstOrThrow();
          return db.document.create({ data: { code: "RUT-012", title: "Egen", areaId: area.id, typeId: type.id } });
        }),
      );
    await make(a.unitId);
    await expect(make(a.unitId)).rejects.toThrow();
    await make(a2);
    expect(await withUnit(a.unitId, () => prisma.documentType.count())).toBe(5);
  });

  it("inläsning från Excel: hoppar över det som finns, lägger till områden och typer, och håller sig till enheten", async () => {
    const lo = `lo-${stamp}@test.invalid`;
    expect(await addPerson(actor, a.unitId, { name: "Lo Berg", email: lo, role: "STAFF" })).toMatchObject({ ok: true });
    const row = (code: string, extra: Partial<ImportRow> = {}): ImportRow => ({ line: 2, code, title: `Titel ${code}`, area: "Kvalitet", type: "Rutin", version: "1", signedAt: "2026-01-15", validMonths: 24, owner: "", location: "", ...extra });
    const rows = [row("RUT-012"), row("XLS-1", { owner: lo.toUpperCase() }), row("XLS-2", { area: "miljö", type: "Checklista", owner: "Okänd Person" }), row("XLS-3", { area: "Miljö", owner: "lo berg" })];
    // Planen ändrar inget. RUT-012 finns redan på enheten (från testet ovan).
    const plan = await withUnit(a.unitId, () => planImport(rows));
    expect(plan).toMatchObject({ skipped: ["RUT-012"], newAreas: ["miljö"], newTypes: ["Checklista"], noOwner: ["XLS-2"] });
    expect(plan.rows.map((r) => r.code)).toEqual(["XLS-1", "XLS-2", "XLS-3"]);
    expect(await withUnit(a.unitId, () => prisma.document.count())).toBe(1);

    const author = await withUnit(a.unitId, () => prisma.user.findFirstOrThrow({ where: { account: { email: lo } } }));
    expect(await withUnit(a.unitId, () => audited(actor, (db) => saveImport(db, rows, author.id)))).toEqual({ imported: 3, skipped: 1 });
    const docs = await withUnit(a.unitId, () => prisma.document.findMany({ where: { code: { startsWith: "XLS-" } }, include: { area: true, type: true, versions: true }, orderBy: { code: "asc" } }));
    expect(docs.map((d) => [d.code, d.area.name, d.type.name, d.ownerId === author.id])).toEqual([["XLS-1", "Kvalitet", "Rutin", true], ["XLS-2", "miljö", "Checklista", false], ["XLS-3", "miljö", "Rutin", true]]);
    expect(docs[0]!.versions).toHaveLength(1);
    expect(docs[0]!.versions[0]).toMatchObject({ version: "1", validMonths: 24, createdById: author.id });
    expect(docs[0]!.versions[0]!.reviewAt.toISOString().slice(0, 10)).toBe("2028-01-15");
    // Samma fil en gång till: allt finns redan, och inget läggs in dubbelt.
    expect(await withUnit(a.unitId, () => audited(actor, (db) => saveImport(db, rows, author.id)))).toEqual({ imported: 0, skipped: 4 });
    expect(await withUnit(a.unitId, () => prisma.documentArea.count({ where: { name: { equals: "miljö", mode: "insensitive" } } }))).toBe(1);
    // En annan enhet ser inget av det, och där skulle samma fil läsas in från början.
    expect(await withUnit(b.unitId, () => prisma.document.count({ where: { code: { startsWith: "XLS-" } } }))).toBe(0);
    expect((await withUnit(b.unitId, () => planImport(rows))).rows).toHaveLength(4);
    // Varje dokument står i ändringsloggen.
    expect(await prisma.auditLog.count({ where: { companyId: a.companyId, tableName: "Document", operation: "INSERT", newData: { path: ["code"], string_starts_with: "XLS-" } } })).toBe(3);
  });

  it("aktiviteterna i Året hålls isär mellan enheter, och står i ändringsloggen med namn", async () => {
    const demo = await prisma.company.findFirstOrThrow({ where: { name: "Lindqvist Mekaniska", isDemo: true }, include: { units: true } });
    expect(await withUnit(a.unitId, () => activityRows(30, yearMessages.sv))).toEqual([]);
    const other = (await withUnit(demo.units[0]!.id, () => prisma.activity.findFirstOrThrow())).id;
    expect(await withUnit(a.unitId, () => prisma.activity.findFirst({ where: { id: other } }))).toBeNull();
    // En annan enhet kan inte markera den som gjord: raden hittas inte.
    expect((await withUnit(a.unitId, () => audited(actor, (db) => db.activity.updateMany({ where: { id: other }, data: { name: "Kapad" } })))).count).toBe(0);
    const made = await withUnit(a.unitId, () =>
      audited(actor, async (db) => {
        const act = await db.activity.create({ data: { name: "Egen rond", intervalMonths: 3, nextAt: new Date("2027-01-10T00:00:00Z") } });
        await db.activityCompletion.create({ data: { activityId: act.id, doneAt: new Date("2026-10-10T00:00:00Z"), note: "Klart" } });
        return act.id;
      }),
    );
    const log = await prisma.auditLog.findMany({ where: { companyId: a.companyId, tableName: { in: ["Activity", "ActivityCompletion"] } }, orderBy: { seq: "asc" } });
    expect(log.map((l) => `${l.tableName} ${l.operation}`)).toEqual(["Activity INSERT", "ActivityCompletion INSERT"]);
    expect(log[1]!.context).toMatchObject({ activity: "Egen rond" });
    expect(log[0]!.unitId).toBe(a.unitId);
    expect(await withUnit(a2, () => prisma.activity.findFirst({ where: { id: made } }))).toBeNull();
  });
});

describe("företagets utseende", () => {
  const petrol = { brand: "#06777b", from: "#06777b", to: "#2e5f8f", accent: "#fbb045", font: "poppins" as const };

  it("sparas på företaget och står i ändringsloggen, val för val", async () => {
    const themed = await createCompany(actor, `Färg ${stamp}`, "Enheten", { isDemo: true, theme: petrol });
    try {
      const saved = await prisma.company.findUniqueOrThrow({ where: { id: themed.company.id } });
      expect(themeOf(saved.theme)).toEqual(petrol);
      await audited(actor, (db) => db.company.update({ where: { id: themed.company.id }, data: { theme: { ...petrol, brand: "#2e7d5b" } } }));
      await audited(actor, (db) => db.company.update({ where: { id: themed.company.id }, data: { theme: Prisma.DbNull } }));
      const m = MESSAGES.sv;
      const words: AuditWords = { m: m.audit, roles: m.roles, languages: { SV: "Svenska", EN: "English" }, onOff: { on: "På", off: "Av" }, moduleName: (k) => k };
      const { rows } = await auditPage({ companyId: themed.company.id, unitId: themed.unit.id }, 1, words);
      const changes = rows.filter((r) => r.title === "Ändrade företagets inställningar").map((r) => r.changes);
      // Senaste först: tillbaka till standarden, och före det en ny huvudfärg.
      expect(changes[0]).toEqual([
        { field: "Huvudfärg", from: "#2e7d5b", to: "–" },
        { field: "Toningens början", from: "#06777b", to: "–" },
        { field: "Toningens slut", from: "#2e5f8f", to: "–" },
        { field: "Accentfärg", from: "#fbb045", to: "–" },
        { field: "Typsnitt", from: "Poppins", to: "–" },
      ]);
      expect(changes[1]).toEqual([{ field: "Huvudfärg", from: "#06777b", to: "#2e7d5b" }]);
    } finally {
      await audited(actor, (db) => db.company.deleteMany({ where: { id: themed.company.id } }));
    }
  });
});
