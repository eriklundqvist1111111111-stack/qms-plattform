import { describe, expect, it } from "vitest";
import { audited, type Actor } from "../audit";
import { prisma } from "../db";
import { resetDemo } from "../demo";
import { SCOPED_MODELS } from "../scoped-models";
import { unscoped, withUnit } from "../scope";
import { MODULES } from "../../modules/registry";
import { seedModuleDemos } from "../../modules/demo";
import { setUpCompany } from "../../packs/setup";

// Kund-isoleringen, tabell för tabell (docs/sakerhet.md). Testet går igenom VARJE tabell med enhetens data, också
// de som läggs till senare, och prövar att ett annat företag varken kan läsa, räkna, ändra eller ta bort en rad
// ens när det har radens id. Raderna kommer från demon, som har exempel i nästan alla tabeller.
// Körs med `npm run test:db`.
const actor: Actor = { id: null, name: "Test", email: null };
const stamp = Date.now();

type Delegate = {
  findMany: (args: unknown) => Promise<{ id: string }[]>;
  findFirst: (args: unknown) => Promise<unknown>;
  count: (args: unknown) => Promise<number>;
  updateMany: (args: unknown) => Promise<{ count: number }>;
  deleteMany: (args: unknown) => Promise<{ count: number }>;
};
const delegate = (client: unknown, model: string) => (client as Record<string, Delegate>)[model.charAt(0).toLowerCase() + model.slice(1)]!;

describe("ett företag kommer inte åt ett annat företags rader", () => {
  it("gäller varje tabell med enhetens data: läsa, räkna, ändra och ta bort, också med radens id", async () => {
    await resetDemo({ modules: MODULES.map((m) => m.key), pack: "general", seed: seedModuleDemos });
    const demo = await unscoped(() => prisma.company.findFirstOrThrow({ where: { name: "Lindqvist Mekaniska", isDemo: true }, include: { units: true } }));
    const victim = demo.units[0]!.id;
    const made = await setUpCompany({ company: `Inkräktaren ${stamp}`, unit: "Enheten", name: "Ivar", email: `inkraktaren-${stamp}@test.invalid`, pack: "general" });
    if (!made.ok) throw new Error(made.error);
    const intruder = made.unitId;

    const covered: string[] = [];
    const empty: string[] = [];
    for (const model of [...SCOPED_MODELS].sort()) {
      // Offrets rader, hämtade utan spärr (bara läsning går utan enhet).
      const ids = (await unscoped(() => delegate(prisma, model).findMany({ where: { unitId: victim }, select: { id: true }, take: 3 }))).map((r) => r.id);
      if (ids.length === 0) {
        empty.push(model);
        continue;
      }
      covered.push(model);
      const where = { id: { in: ids } };
      // Inkräktaren har id:na, men hittar ingenting.
      expect(await withUnit(intruder, () => delegate(prisma, model).findMany({ where, select: { id: true } })), `${model}: läsa`).toEqual([]);
      expect(await withUnit(intruder, () => delegate(prisma, model).findFirst({ where: { id: ids[0] } })), `${model}: läsa en`).toBeNull();
      expect(await withUnit(intruder, () => delegate(prisma, model).count({ where })), `${model}: räkna`).toBe(0);
      // Och kan varken ändra eller ta bort dem: ingen rad träffas.
      const changed = await withUnit(intruder, () => audited(actor, (db) => delegate(db, model).updateMany({ where, data: {} })));
      expect(changed.count, `${model}: ändra`).toBe(0);
      const removed = await withUnit(intruder, () => audited(actor, (db) => delegate(db, model).deleteMany({ where })));
      expect(removed.count, `${model}: ta bort`).toBe(0);
      // Raderna finns kvar hos offret.
      expect(await unscoped(() => delegate(prisma, model).count({ where: { ...where, unitId: victim } })), `${model}: kvar`).toBe(ids.length);
    }
    // Testet ska verkligen ha prövat det mesta: demon har exempel i de flesta tabellerna. Tabellerna utan
    // exempel räknas upp, så att det syns om listan växer.
    expect(covered.length).toBeGreaterThanOrEqual(40);
    expect(covered).toEqual(expect.arrayContaining(["Action", "Document", "DocumentVersion", "Report", "Risk", "Equipment", "Supplier", "Change", "Checklist", "User"]));
    expect(empty.length + covered.length).toBe(SCOPED_MODELS.size);
    console.info(`Kund-isolering: ${covered.length} tabeller prövade. Utan exempel i demon: ${empty.join(", ") || "inga"}.`);
  });
});
