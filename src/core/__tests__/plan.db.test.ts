import { describe, expect, it } from "vitest";
import { audited } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { companyForOwner, setCompanyPlan } from "../company-store";
import { prisma } from "../db";
import { MESSAGES } from "../i18n";
import { askForModule, listModuleRequests, removeModuleRequest } from "../module-requests";
import { planOf } from "../plan";
import { unscoped, withUnit } from "../scope";
import { auditWords } from "../../modules/audit-words";
import { setUpCompany } from "../../packs/setup";

// Avtalet mot databasen (docs/kunder.md): ägaren bestämmer vad som ingår, det som inte ingår stängs av, och
// kundens frågor om fler moduler sparas till ägarsidan. Körs med `npm run test:db`.
const stamp = Date.now();
const owner = { id: null, name: "Ägaren av tjänsten", email: null };

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Enheten", name: "Rut", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "general" });
  if (!made.ok) throw new Error(made.error);
  const row = () => unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId }, select: { modules: true, levels: true, included: true } }));
  const ask = (moduleKey: string, extended = false) => askForModule({ companyId: made.companyId, companyName: `${name} ${stamp}`, unitId: made.unitId, moduleKey, extended, byName: "Rut", byEmail: `${name.toLowerCase()}-${stamp}@test.invalid` }, { subject: "Fråga", text: "Fråga" });
  return { ...made, name: `${name} ${stamp}`, row, ask };
}

describe("avtalet", () => {
  it("från början ingår allt, och när avtalet krymper stängs det av som inte ingår", async () => {
    const c = await company("Avtal1");
    const start = await c.row();
    expect(start.included).toBeNull();
    expect(start.modules).toContain("documents");
    expect(start.modules).toContain("reports");
    // Nivån Utökad är vald för två moduler.
    await withUnit(c.unitId, () => audited(owner, (db) => db.company.update({ where: { id: c.companyId }, data: { levels: { documents: "extended", reports: "extended" } } })));

    expect(await setCompanyPlan(owner, c.companyId, { modules: ["documents", "equipment"], extended: [] })).toBe(true);
    let now = await c.row();
    expect(planOf(now.included)).toEqual({ modules: ["documents", "equipment"], extended: [] });
    // Bara det som ingår är kvar påslaget (Utrustning ingår men var aldrig på), och Utökad är tillbaka på Enkel.
    expect(now.modules).toEqual(["documents"]);
    expect(now.levels).toBeNull();

    // Ändringsloggen säger att ägaren ändrade avtalet, i ägarens namn.
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "Company" }, orderBy: { seq: "desc" }, take: 1 }));
    expect(log[0]!.actorName).toBe("Ägaren av tjänsten");
    expect(describeEntry(log[0]!, auditWords(MESSAGES.sv, "sv", "general")).title).toBe("Ägaren ändrade vad som ingår i avtalet");

    // Allt ingår igen: inget slås på av sig självt, det gör kunden.
    expect(await setCompanyPlan(owner, c.companyId, null)).toBe(true);
    now = await c.row();
    expect([now.included, now.modules]).toEqual([null, ["documents"]]);
    // Ett företag som inte finns, och demon, går inte att ändra.
    expect(await setCompanyPlan(owner, "finns-inte", null)).toBe(false);
    const demo = await unscoped(() => prisma.company.findFirst({ where: { isDemo: true }, select: { id: true } }));
    if (demo) expect(await setCompanyPlan(owner, demo.id, { modules: [], extended: [] })).toBe(false);
  });

  it("kundens fråga om en modul sparas en gång, syns för ägaren, och försvinner när modulen läggs till i avtalet", async () => {
    const c = await company("Avtal2");
    const other = await company("Avtal3");
    await setCompanyPlan(owner, c.companyId, { modules: ["documents"], extended: [] });
    expect(await c.ask("changes")).toBe("asked");
    expect(await c.ask("changes")).toBe("again");
    expect(await c.ask("documents", true)).toBe("asked");
    expect(await other.ask("changes")).toBe("asked");
    const mine = (await companyForOwner(c.companyId))!.moduleRequests;
    expect(mine.map((r) => [r.moduleKey, r.extended, r.byName])).toEqual([["changes", false, "Rut"], ["documents", true, "Rut"]]);
    expect((await listModuleRequests()).filter((r) => r.companyId === c.companyId || r.companyId === other.companyId).map((r) => r.company.name).sort()).toEqual([c.name, c.name, other.name].sort());

    // Ändringshantering läggs till i avtalet: frågan om den är besvarad. Frågan om Utökad står kvar.
    await setCompanyPlan(owner, c.companyId, { modules: ["documents", "changes"], extended: [] });
    expect((await companyForOwner(c.companyId))!.moduleRequests.map((r) => [r.moduleKey, r.extended])).toEqual([["documents", true]]);
    await setCompanyPlan(owner, c.companyId, { modules: ["documents", "changes"], extended: ["documents"] });
    expect((await companyForOwner(c.companyId))!.moduleRequests).toEqual([]);
    // Det andra företagets fråga rörs inte, och ägaren kan bocka av den.
    const theirs = (await companyForOwner(other.companyId))!.moduleRequests;
    expect(theirs).toHaveLength(1);
    await removeModuleRequest(theirs[0]!.id);
    expect((await companyForOwner(other.companyId))!.moduleRequests).toEqual([]);
  });
});
