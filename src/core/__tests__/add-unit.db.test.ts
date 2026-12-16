import { describe, expect, it } from "vitest";
import { addPerson, addUnit, companyUnits, switchTo, unitsFor, userForLogin } from "../accounts";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { prisma } from "../db";
import { MESSAGES } from "../i18n";
import { ScopeError, unscoped, withUnit } from "../scope";
import { auditWords } from "../../modules/audit-words";
import { packOf } from "../../packs/registry";
import { enablePackModules, setUpCompany } from "../../packs/setup";

// Flera enheter mot databasen (docs/grunden.md): en ansvarig lägger till en enhet, blir ansvarig där med
// samma inloggning, och byter mellan sina enheter. Enheternas uppgifter hålls isär. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };

async function company(name: string) {
  const email = `${name.toLowerCase()}-${stamp}@test.invalid`;
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Förskolan Eken", name: "Rut", email, pack: "preschool" });
  if (!made.ok) throw new Error(made.error);
  const account = await unscoped(() => prisma.account.findUniqueOrThrow({ where: { email } }));
  const setup = (db: Parameters<typeof enablePackModules>[0]) => enablePackModules(db, packOf("preschool"), "sv");
  const add = (unit: string) => addUnit(actor, made.companyId, unit, { accountId: account.id, name: "Rut" }, setup);
  return { ...made, account, add };
}

describe("en enhet till", () => {
  it("den som lägger till enheten blir ansvarig där, och enheten börjar med det företagets moduler behöver", async () => {
    const c = await company("Enhet1");
    expect((await companyUnits(c.companyId)).map((u) => [u.name, u.people])).toEqual([["Förskolan Eken", 1]]);
    const added = await c.add("Förskolan Linden");
    if (!added.ok) throw new Error(added.error);
    expect((await companyUnits(c.companyId)).map((u) => [u.name, u.people])).toEqual([["Förskolan Eken", 1], ["Förskolan Linden", 1]]);
    expect((await unitsFor(c.account.id)).map((u) => [u.unitName, u.role])).toEqual([["Förskolan Eken", "ADMIN"], ["Förskolan Linden", "ADMIN"]]);
    // Dokumentens områden och typer finns på den nya enheten, som på den första.
    const areas = (unitId: string) => withUnit(unitId, () => prisma.documentArea.count());
    expect(await areas(added.unitId)).toBe(await areas(c.unitId));
    expect(await areas(added.unitId)).toBeGreaterThan(0);

    // Samma namn en gång till går inte, hur det än skrivs.
    expect(await c.add("förskolan linden")).toEqual({ ok: false, error: "name-used" });
    expect(await c.add("FÖRSKOLAN EKEN")).toEqual({ ok: false, error: "name-used" });

    // Ändringsloggen säger att enheten skapades.
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "Unit" }, orderBy: { seq: "asc" } }));
    expect(log.map((e) => describeEntry(e, auditWords(MESSAGES.sv, "sv", "preschool")).title)).toEqual(["Skapade enheten Förskolan Eken", "Skapade enheten Förskolan Linden"]);
  });

  it("enheternas uppgifter hålls isär, och personen byter bara till sina egna rader", async () => {
    const c = await company("Enhet2");
    const other = await company("Enhet3");
    const added = await c.add("Förskolan Linden");
    if (!added.ok) throw new Error(added.error);
    await withUnit(c.unitId, () => audited(actor, (db) => db.action.create({ data: { title: "Laga grinden på Eken", doneAt: new Date() } })));
    expect(await withUnit(added.unitId, () => prisma.action.count())).toBe(0);
    expect(await withUnit(c.unitId, () => prisma.action.count())).toBe(1);

    const [eken, linden] = await unitsFor(c.account.id);
    // Vid inloggningen öppnas enheten personen senast valde, annars den första.
    expect(await userForLogin(c.account.id)).toBe(eken!.userId);
    expect(await userForLogin(c.account.id, linden!.userId)).toBe(linden!.userId);
    expect(await userForLogin(c.account.id, "en-rad-som-inte-finns")).toBe(eken!.userId);
    expect(await switchTo(c.account.id, linden!.userId)).toBe(linden!.userId);
    // En annan persons rad, eller ett annat företags, går inte att byta till.
    const kim = await addPerson(actor, added.unitId, { name: "Kim", email: `kim-${stamp}@test.invalid`, role: "STAFF" });
    if (!kim.ok) throw new Error(kim.error);
    expect(await switchTo(c.account.id, kim.userId)).toBeNull();
    expect(await switchTo(c.account.id, (await unitsFor(other.account.id))[0]!.userId)).toBeNull();
    // Kim finns bara på Linden. Blir Rut avstängd där går det inte att byta dit.
    expect((await companyUnits(c.companyId)).map((u) => u.people)).toEqual([1, 2]);
    await withUnit(added.unitId, () => audited(actor, (db) => db.user.updateMany({ where: { id: linden!.userId }, data: { active: false } })));
    expect(await switchTo(c.account.id, linden!.userId)).toBeNull();
    expect(await userForLogin(c.account.id, linden!.userId)).toBe(eken!.userId);

    // En inloggning från ett annat företag kan inte bli ansvarig på en ny enhet här.
    await expect(addUnit(actor, c.companyId, "Kapad enhet", { accountId: other.account.id, name: "Eva" })).rejects.toBeInstanceOf(ScopeError);
    expect((await companyUnits(c.companyId)).map((u) => u.name)).toEqual(["Förskolan Eken", "Förskolan Linden"]);
  });
});
