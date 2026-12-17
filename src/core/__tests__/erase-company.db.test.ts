import { describe, expect, it } from "vitest";
import { audited } from "../audit";
import { eraseCompany, setCompanyStatus } from "../company-store";
import { prisma } from "../db";
import { unscoped, withUnit } from "../scope";
import { setUpCompany } from "../../packs/setup";

// Att ta bort ett företag med alla uppgifter (docs/kunder.md). Ändringsloggen är låst i databasen: undantaget
// gäller bara det avslutade företag som ägaren tar bort. Körs med `npm run test:db`.
const stamp = Date.now();
const owner = { id: null, name: "Ägaren av tjänsten", email: null };

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Enheten", name: "Rut", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "general" });
  if (!made.ok) throw new Error(made.error);
  await withUnit(made.unitId, () => audited(owner, (db) => db.action.createMany({ data: [{ title: "Byt batteri" }, { title: "Måla staketet" }] })));
  return { ...made, name: `${name} ${stamp}` };
}

const left = (companyId: string, unitId: string) =>
  unscoped(async () => ({
    company: await prisma.company.count({ where: { id: companyId } }),
    units: await prisma.unit.count({ where: { companyId } }),
    accounts: await prisma.account.count({ where: { companyId } }),
    users: await prisma.user.count({ where: { unitId } }),
    actions: await prisma.action.count({ where: { unitId } }),
    log: await prisma.auditLog.count({ where: { companyId } }),
  }));

describe("ta bort ett företag", () => {
  it("bara ett avslutat företag, och bara när namnet är avskrivet", async () => {
    const c = await company("Bort1");
    expect(await eraseCompany(c.companyId, c.name)).toBe("not-closed");
    await setCompanyStatus(owner, c.companyId, { status: "PAUSED", activeUntil: null, note: "" });
    expect(await eraseCompany(c.companyId, c.name)).toBe("not-closed");
    await setCompanyStatus(owner, c.companyId, { status: "CLOSED", activeUntil: null, note: "Sa upp sig" });
    expect(await eraseCompany(c.companyId, "Fel namn")).toBe("name");
    expect(await eraseCompany(c.companyId, "")).toBe("name");
    expect(await eraseCompany("finns-inte", c.name)).toBe("gone");
    const before = await left(c.companyId, c.unitId);
    expect(before).toMatchObject({ company: 1, units: 1, accounts: 1, users: 1, actions: 2 });
    expect(before.log).toBeGreaterThan(3);

    // Allt försvinner, även ändringsloggen och ägarens anteckning. Kvar blir en rad om att företaget fanns.
    expect(await eraseCompany(c.companyId, ` ${c.name} `)).toBe("ok");
    expect(await left(c.companyId, c.unitId)).toEqual({ company: 0, units: 0, accounts: 0, users: 0, actions: 0, log: 0 });
    expect(await prisma.ownerNote.count({ where: { companyId: c.companyId } })).toBe(0);
    expect(await prisma.erasedCompany.findFirst({ where: { name: c.name } })).toMatchObject({ units: 1, people: 1 });
    expect(await eraseCompany(c.companyId, c.name)).toBe("gone");
  });

  it("demoföretag tas inte bort, och loggen för ett annat företag är fortfarande låst", async () => {
    const demo = await unscoped(() => prisma.company.findFirst({ where: { isDemo: true } }));
    if (demo) expect(await eraseCompany(demo.id, demo.name)).toBe("gone");

    const a = await company("Bort2");
    const b = await company("Bort3");
    await setCompanyStatus(owner, a.companyId, { status: "CLOSED", activeUntil: null, note: "" });
    // Utan undantaget vägrar databasen ta bort ett företags logg, även för ett avslutat företag.
    await expect(unscoped(() => prisma.company.delete({ where: { id: a.companyId } }))).rejects.toThrow(/change log cannot be changed or deleted/);
    await expect(unscoped(() => prisma.auditLog.deleteMany({ where: { companyId: b.companyId } }))).rejects.toThrow(/change log cannot be changed or deleted/);
    // Undantaget gäller bara företaget som tas bort: det andra företagets logg går inte att röra i samma ändring.
    await expect(
      unscoped(() =>
        prisma.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT set_config('qms.erase_company', ${a.companyId}, true) AS a`;
          await tx.auditLog.deleteMany({ where: { companyId: b.companyId } });
        }),
      ),
    ).rejects.toThrow(/change log cannot be changed or deleted/);
    expect((await left(b.companyId, b.unitId)).log).toBeGreaterThan(3);
    expect(await eraseCompany(a.companyId, a.name)).toBe("ok");
    expect((await left(b.companyId, b.unitId)).company).toBe(1);
    // Efteråt gäller låset som vanligt.
    await expect(unscoped(() => prisma.auditLog.deleteMany({ where: { companyId: b.companyId } }))).rejects.toThrow(/change log cannot be changed or deleted/);
  });
});
