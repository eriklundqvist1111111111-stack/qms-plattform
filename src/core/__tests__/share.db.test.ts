import { describe, expect, it } from "vitest";
import { addUnit, unitsFor } from "../accounts";
import { audited, type Actor } from "../audit";
import { fromIso, todayIso } from "../dates";
import { prisma } from "../db";
import { unscoped, withUnit } from "../scope";
import { HOOKS } from "../../modules/hook-registry";
import { nextDate } from "../../modules/checks/rules";
import { packOf } from "../../packs/registry";
import { enablePackModules, setUpCompany } from "../../packs/setup";

// Gemensamma underlag mot databasen (docs/grunden.md): checklistorna, dokumentregistret och policyns text
// kopieras från en enhet till en annan, utan att något som redan finns skrivs över. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const today = todayIso();

async function twoUnits(name: string) {
  const email = `${name.toLowerCase()}-${stamp}@test.invalid`;
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Eken", name: "Rut", email, pack: "preschool" });
  if (!made.ok) throw new Error(made.error);
  const account = await unscoped(() => prisma.account.findUniqueOrThrow({ where: { email } }));
  const added = await addUnit(actor, made.companyId, "Linden", { accountId: account.id, name: "Rut" }, (db) => enablePackModules(db, packOf("preschool"), "sv"));
  if (!added.ok) throw new Error(added.error);
  const rows = await unitsFor(account.id);
  const from = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const to = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(added.unitId, () => audited(actor, fn));
  /** Kopierar en moduls underlag från Eken till Linden, som sidan gör. */
  const copy = async (key: string) => {
    const found = await withUnit(made.unitId, () => HOOKS[key]!.share!.read("sv"));
    return found ? { ...found, result: await to((db) => HOOKS[key]!.share!.write(db, found.data, { id: rows.find((r) => r.unitId === added.unitId)!.userId, name: "Rut" }, "sv")) } : null;
  };
  return { from, to, copy, a: made.unitId, b: added.unitId };
}

describe("gemensamma underlag", () => {
  it("checklistorna kopieras med punkter och intervall, och de som redan finns lämnas som de är", async () => {
    const c = await twoUnits("Dela1");
    expect(await c.copy("checks")).toBeNull();
    await c.from(async (db) => {
      await db.checklist.create({ data: { name: "Gården", note: "Varje vecka", items: ["Grinden stänger", "Sanden är ren"], interval: "w1", nextAt: fromIso(today), viaQr: true } });
      await db.checklist.create({ data: { name: "Brandskyddet", items: ["Släckaren hänger på plats"], interval: "m1", nextAt: fromIso(today) } });
      await db.checklist.create({ data: { name: "Gammal lista", items: ["Något"], interval: "m1", nextAt: fromIso(today), active: false } });
    });
    await c.to((db) => db.checklist.create({ data: { name: "gården", items: ["Lindens egen punkt"], interval: "m3", nextAt: fromIso(today) } }));
    const first = await c.copy("checks");
    expect(first).toMatchObject({ label: "Checklistor", result: { added: 1, skipped: 1 } });
    const there = await withUnit(c.b, () => prisma.checklist.findMany({ orderBy: { name: "asc" } }));
    expect(there.map((l) => [l.name, l.items, l.interval])).toEqual([["Brandskyddet", ["Släckaren hänger på plats"], "m1"], ["gården", ["Lindens egen punkt"], "m3"]]);
    // Nästa tillfälle räknas från i dag, och ansvarig, plats och QR väljs på den nya enheten.
    expect(there[0]).toMatchObject({ ownerId: null, placeId: null, viaQr: false, active: true });
    expect(there[0]!.nextAt.toISOString().slice(0, 10)).toBe(nextDate(today, "m1"));
    // En gång till lägger inte in något nytt.
    expect((await c.copy("checks"))!.result).toEqual({ added: 0, skipped: 2 });
    // Källan är orörd.
    expect(await withUnit(c.a, () => prisma.checklist.count())).toBe(3);
  });

  it("dokumentregistret kopieras med gällande version, och områden och typer som saknas läggs till", async () => {
    const c = await twoUnits("Dela2");
    expect(await c.copy("documents")).toBeNull();
    await c.from(async (db) => {
      const area = await db.documentArea.create({ data: { name: "Egna rutiner" } });
      const type = await db.documentType.findFirstOrThrow();
      const doc = await db.document.create({ data: { code: "RUT-1", title: "Rutin för hämtning", areaId: area.id, typeId: type.id, location: "Pärmen i hallen" } });
      await db.documentVersion.create({ data: { documentId: doc.id, version: "1", validMonths: 12, signedAt: fromIso("2026-01-10"), reviewAt: fromIso("2027-01-10"), obsoleteAt: fromIso("2026-06-01") } });
      await db.documentVersion.create({ data: { documentId: doc.id, version: "2", validMonths: 24, signedAt: fromIso("2026-06-01"), reviewAt: fromIso("2028-06-01") } });
    });
    expect((await c.copy("documents"))!.result).toEqual({ added: 1, skipped: 0 });
    const doc = await withUnit(c.b, () => prisma.document.findFirstOrThrow({ include: { area: true, versions: true } }));
    expect([doc.code, doc.title, doc.area.name, doc.location, doc.ownerId]).toEqual(["RUT-1", "Rutin för hämtning", "Egna rutiner", "Pärmen i hallen", null]);
    expect(doc.versions.map((v) => [v.version, v.validMonths, v.reviewAt.toISOString().slice(0, 10)])).toEqual([["2", 24, "2028-06-01"]]);
    expect((await c.copy("documents"))!.result).toEqual({ added: 0, skipped: 1 });
  });

  it("policyns text läggs in i tomma delar, men enheten fastställer den själv, och en fastställd policy rörs inte", async () => {
    const c = await twoUnits("Dela3");
    expect(await c.copy("workenv")).toBeNull();
    await c.from((db) => db.workPolicy.create({ data: { content: { mal: "Ingen ska bli sjuk av arbetet.", ansvar: "Rektorn ansvarar.", tom: "  " }, doneParts: ["mal", "ansvar"], adoptedAt: new Date(), adoptedByName: "Rut" } }));
    await c.to((db) => db.workPolicy.create({ data: { content: { ansvar: "Lindens egen text." } } }));
    expect((await c.copy("workenv"))!.result).toEqual({ added: 1, skipped: 1 });
    const policy = await withUnit(c.b, () => prisma.workPolicy.findFirstOrThrow());
    expect(policy.content).toEqual({ ansvar: "Lindens egen text.", mal: "Ingen ska bli sjuk av arbetet." });
    expect([policy.doneParts, policy.adoptedAt]).toEqual([[], null]);
    // Är policyn fastställd på den andra enheten ändras ingenting där.
    await c.to((db) => db.workPolicy.updateMany({ data: { content: {}, adoptedAt: new Date() } }));
    expect((await c.copy("workenv"))!.result).toEqual({ added: 0, skipped: 2 });
    expect((await withUnit(c.b, () => prisma.workPolicy.findFirstOrThrow())).content).toEqual({});
  });
});
