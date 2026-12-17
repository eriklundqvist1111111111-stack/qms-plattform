import { describe, expect, it } from "vitest";
import { addPerson } from "../accounts";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { prisma } from "../db";
import { MESSAGES } from "../i18n";
import { unscoped, withUnit } from "../scope";
import { auditWords } from "../../modules/audit-words";
import { messages } from "../../modules/changes/messages";
import { changeActions, counts, loadChanges } from "../../modules/changes/store";
import { approveChange, assessChange, proposeChange, rejectChange, updateProposal } from "../../modules/changes/write";
import { setUpCompany } from "../../packs/setup";

// Ändringshanteringen mot databasen (docs/andringar.md): förslag, bedömning, godkännande av en annan ansvarig,
// åtgärderna i handlingsplanen, ändringsloggen och spärren mellan enheter. Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const m = messages.sv;

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Enheten", name: "Rut", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "general" });
  if (!made.ok) throw new Error(made.error);
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const read = <T>(fn: () => Promise<T>) => withUnit(made.unitId, fn);
  const person = async (n: string, role: "ADMIN" | "STAFF") => {
    const added = await addPerson(actor, made.unitId, { name: n, email: `${n.toLowerCase()}-${name.toLowerCase()}-${stamp}@test.invalid`, role });
    if (!added.ok) throw new Error(added.error);
    return { id: added.userId, name: n };
  };
  const admin = await read(() => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  return { ...made, run, read, person, rut: { id: admin.id, name: admin.name } };
}

const proposal = { title: "Ny svets i hall B", what: "En MIG-svets ersätter den gamla", why: "Den gamla går inte att laga", plannedAt: "2027-03-01", responsibleId: "" };
const no = { answer: "no" as const, todo: "" };
const assessment = { dokument: { answer: "yes" as const, todo: "Skriv om svetsinstruktionen" }, risker: { answer: "yes" as const, todo: "Riskbedöm svetsröken" }, utbildning: no, utrustning: no, omvarld: no };

describe("ändringshantering", () => {
  it("förslag, bedömning, och godkännande av en annan ansvarig ger åtgärder i handlingsplanen", async () => {
    const c = await company("Andr1");
    const kim = await c.person("Kim", "STAFF");
    const omar = await c.person("Omar", "ADMIN");
    const stage = (id: string) => c.read(async () => (await prisma.change.findFirstOrThrow({ where: { id } })).stage);

    expect(await c.run((db) => proposeChange(db, { ...proposal, responsibleId: "finns-inte" }, kim))).toBe("user");
    const made = await c.run((db) => proposeChange(db, { ...proposal, responsibleId: kim.id }, kim));
    if (made === "user") throw new Error("förslaget gick inte att lägga in");
    const second = await c.run((db) => proposeChange(db, { ...proposal, title: "Byte av städfirma" }, c.rut));
    if (second === "user") throw new Error("förslaget gick inte att lägga in");
    expect(await c.read(async () => (await loadChanges(false)).map((r) => [r.number, r.title, r.stage, r.responsible?.name ?? null]))).toEqual([[2, "Byte av städfirma", "proposed", null], [1, "Ny svets i hall B", "proposed", "Kim"]]);

    // Ett förslag går inte att godkänna innan det är bedömt.
    expect(await c.run((db) => approveChange(db, made.id, omar, m))).toBe("gone");
    expect(await c.run((db) => assessChange(db, made.id, assessment, "Röken kan bli värre", c.rut))).toBe("ok");
    expect(await stage(made.id)).toBe("assessed");
    expect(await c.read(() => counts())).toEqual({ proposed: 1, assessed: 1, doing: 0, rejected: 0 });
    // Ändras förslaget efter bedömningen går det tillbaka till bedömning.
    expect(await c.run((db) => updateProposal(db, made.id, { ...proposal, what: "Två svetsar", responsibleId: kim.id }))).toBe("ok");
    expect(await stage(made.id)).toBe("proposed");
    expect(await c.run((db) => assessChange(db, made.id, assessment, "Röken kan bli värre", c.rut))).toBe("ok");

    // Den som föreslog får inte godkänna eller avslå. Inga åtgärder finns förrän ändringen är godkänd.
    expect(await c.run((db) => approveChange(db, made.id, kim, m))).toBe("own");
    expect(await c.run((db) => rejectChange(db, made.id, "Nej", kim))).toBe("own");
    expect(await c.read(() => changeActions(made.id))).toEqual([]);
    expect(await c.run((db) => approveChange(db, made.id, omar, m))).toBe("ok");
    expect(await c.run((db) => approveChange(db, made.id, omar, m))).toBe("gone");
    expect(await stage(made.id)).toBe("doing");

    // En åtgärd per Ja, hos den som håller i ändringen, med dagen ändringen är planerad till.
    const actions = await c.read(() => prisma.action.findMany({ where: { source: "changes" }, orderBy: { title: "asc" }, select: { title: true, why: true, sourceKey: true, responsibleId: true, dueDate: true } }));
    expect(actions.map((a) => [a.title, a.sourceKey, a.responsibleId, a.dueDate?.toISOString().slice(0, 10)])).toEqual([
      ["Ä-1 Ny svets i hall B: Riskbedöm svetsröken", `${made.id}:risker`, kim.id, "2027-03-01"],
      ["Ä-1 Ny svets i hall B: Skriv om svetsinstruktionen", `${made.id}:dokument`, kim.id, "2027-03-01"],
    ]);
    expect(actions[0]!.why).toBe("Från bedömningen av ändringen Ä-1 Ny svets i hall B.");
    expect((await c.read(() => changeActions(made.id))).length).toBe(2);
    // En godkänd ändring går inte att ändra eller bedöma om.
    expect(await c.run((db) => updateProposal(db, made.id, proposal))).toBe("gone");
    expect(await c.run((db) => assessChange(db, made.id, assessment, "", c.rut))).toBe("gone");

    // Den andra ändringen föreslogs av Rut: Omar avslår den. Avslagna syns bara när man ber om dem.
    await c.run((db) => assessChange(db, second.id, { dokument: no, risker: no, utbildning: no, utrustning: no, omvarld: no }, "", c.rut));
    expect(await c.run((db) => rejectChange(db, second.id, "Avtalet gäller ett år till", c.rut))).toBe("own");
    expect(await c.run((db) => rejectChange(db, second.id, "Avtalet gäller ett år till", omar))).toBe("ok");
    expect(await c.read(async () => (await loadChanges(false)).map((r) => r.number))).toEqual([1]);
    expect(await c.read(async () => (await loadChanges(true)).map((r) => [r.number, r.stage]))).toEqual([[2, "rejected"], [1, "doing"]]);

    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "Change" }, orderBy: { seq: "asc" } }));
    expect(log.map((e) => describeEntry(e, auditWords(MESSAGES.sv, "sv", "general")).title)).toEqual([
      "Föreslog ändringen Ä-1 Ny svets i hall B", "Föreslog ändringen Ä-2 Byte av städfirma", "Bedömde ändringen Ä-1 Ny svets i hall B", "Ändrade förslaget Ä-1 Ny svets i hall B",
      "Bedömde ändringen Ä-1 Ny svets i hall B", "Godkände ändringen Ä-1 Ny svets i hall B", "Bedömde ändringen Ä-2 Byte av städfirma", "Avslog ändringen Ä-2 Byte av städfirma",
    ]);
    // Städar: åtgärderna har ett datum långt fram, men görs klara så att inget blir liggande.
    await c.run((db) => db.action.updateMany({ where: { source: "changes" }, data: { doneAt: new Date() } }));
  });

  it("ett annat företag kommer inte åt ändringen, och numren räknas per enhet", async () => {
    const c = await company("Andr2");
    const other = await company("Andr3");
    const made = await c.run((db) => proposeChange(db, proposal, c.rut));
    if (made === "user") throw new Error("förslaget gick inte att lägga in");
    expect(await other.read(() => loadChanges(true))).toEqual([]);
    expect(await other.run((db) => assessChange(db, made.id, assessment, "", other.rut))).toBe("gone");
    expect(await other.run((db) => updateProposal(db, made.id, proposal))).toBe("gone");
    expect(await other.run((db) => approveChange(db, made.id, other.rut, m))).toBe("gone");
    const theirs = await other.run((db) => proposeChange(db, proposal, other.rut));
    if (theirs === "user") throw new Error("förslaget gick inte att lägga in");
    expect(await other.read(async () => (await loadChanges(false)).map((r) => r.number))).toEqual([1]);
    expect(await c.read(async () => (await prisma.change.findFirstOrThrow({ where: { id: made.id } })).stage)).toBe("proposed");
  });
});
