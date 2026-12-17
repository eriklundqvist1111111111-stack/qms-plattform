import { describe, expect, it } from "vitest";
import { addPerson } from "../accounts";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { prisma } from "../db";
import { MESSAGES } from "../i18n";
import { unscoped, withUnit } from "../scope";
import { auditWords } from "../../modules/audit-words";
import { messages } from "../../modules/changes/messages";
import { changeActions, counts, followUps, loadChanges, readyToFinish } from "../../modules/changes/store";
import { approveChange, assessChange, followUpChange, markDone, proposeChange, rejectChange, updateProposal } from "../../modules/changes/write";
import { dueItems, evidenceFor, exportsFor } from "../../modules/hook-registry";
import { addMonths, todayIso } from "../dates";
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
    expect(await c.read(() => counts())).toEqual({ proposed: 1, assessed: 1, doing: 0, followup: 0, closed: 0, rejected: 0 });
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

  it("genomförd först när åtgärderna är klara, uppföljning som stänger eller skickar tillbaka", async () => {
    const c = await company("Andr4");
    const omar = await c.person("Omar", "ADMIN");
    const kim = await c.person("Kim", "STAFF");
    const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: c.companyId } }));
    const on = { ...row, modules: [...row.modules, "changes"] };
    const today = todayIso();
    const later = addMonths(today, 1);
    const stage = (id: string) => c.read(async () => (await prisma.change.findFirstOrThrow({ where: { id } })).stage);
    const evidence = () => c.read(async () => (await evidenceFor(on, { lang: "sv", warnDays: 30, pack: on.pack })).get("changes.handled"));
    expect(await evidence()).toMatchObject({ status: "review", text: "Inga ändringar är inlagda." });

    const made = await c.run((db) => proposeChange(db, { ...proposal, responsibleId: kim.id }, kim));
    if (made === "user") throw new Error("förslaget gick inte att lägga in");
    await c.run((db) => assessChange(db, made.id, assessment, "", c.rut));
    // Inte genomförd innan den är godkänd, och inte medan något i handlingsplanen är öppet.
    expect(await c.run((db) => markDone(db, made.id, later, kim))).toBe("gone");
    await c.run((db) => approveChange(db, made.id, omar, m));
    expect(await c.read(() => readyToFinish())).toEqual([]);
    expect(await c.run((db) => markDone(db, made.id, later, kim))).toBe("open-actions");
    await c.run((db) => db.action.updateMany({ where: { source: "changes" }, data: { doneAt: new Date() } }));
    expect((await c.read(() => readyToFinish())).map((r) => r.number)).toEqual([1]);
    expect(await c.run((db) => followUpChange(db, made.id, true, "För tidigt", kim))).toBe("gone");
    expect(await c.run((db) => markDone(db, made.id, later, kim))).toBe("ok");
    expect(await stage(made.id)).toBe("followup");
    expect(await c.read(() => readyToFinish())).toEqual([]);

    // Uppföljningen står i Året och påminnelserna, hos den som håller i ändringen.
    expect((await c.read(() => followUps())).map((f) => [f.number, f.responsibleId])).toEqual([[1, kim.id]]);
    expect((await c.read(() => dueItems({ company: on }, "sv"))).filter((d) => d.key.startsWith("changes:"))).toEqual([{ key: `changes:${made.id}`, ownerId: kim.id, title: "Följ upp ändringen Ä-1 Ny svets i hall B", due: later, source: "Ändringshantering" }]);
    expect(await evidence()).toMatchObject({ status: "ok" });
    // En uppföljning som skulle ha gjorts: se över.
    await c.run((db) => db.change.update({ where: { id: made.id }, data: { followUpAt: new Date(Date.now() - 3 * 86_400_000) } }));
    expect(await evidence()).toMatchObject({ status: "review", text: "Ändringar som skulle ha följts upp: 1." });

    // Det blev inte som tänkt: tillbaka till bedömning, och ändringen ska godkännas på nytt.
    expect(await c.run((db) => followUpChange(db, made.id, false, "Röken blev värre", kim))).toBe("ok");
    expect(await c.read(() => prisma.change.findFirstOrThrow({ where: { id: made.id }, select: { stage: true, followUpOk: true, followUpNote: true, approvedAt: true, assessedAt: true, doneAt: true, followUpAt: true } }))).toEqual({ stage: "proposed", followUpOk: false, followUpNote: "Röken blev värre", approvedAt: null, assessedAt: null, doneAt: null, followUpAt: null });
    expect(await c.run((db) => markDone(db, made.id, later, kim))).toBe("gone");
    await c.run((db) => assessChange(db, made.id, { ...assessment, dokument: no, risker: { answer: "yes", todo: "Sätt upp ett utsug" } }, "", c.rut));
    await c.run((db) => approveChange(db, made.id, omar, m));
    // Den nya omgången gav en ny åtgärd. De gamla ligger kvar som klara.
    expect((await c.read(() => changeActions(made.id))).map((a) => `${a.title}: ${a.doneAt ? "klar" : "öppen"}`).sort()).toEqual(["Ä-1 Ny svets i hall B: Riskbedöm svetsröken: klar", "Ä-1 Ny svets i hall B: Skriv om svetsinstruktionen: klar", "Ä-1 Ny svets i hall B: Sätt upp ett utsug: öppen"]);
    await c.run((db) => db.action.updateMany({ where: { source: "changes" }, data: { doneAt: new Date() } }));
    expect(await c.run((db) => markDone(db, made.id, today, kim))).toBe("ok");
    expect(await c.run((db) => followUpChange(db, made.id, true, "Utsuget tar röken", kim))).toBe("ok");
    expect(await c.run((db) => followUpChange(db, made.id, true, "En gång till", kim))).toBe("gone");
    expect(await c.read(() => prisma.change.findFirstOrThrow({ where: { id: made.id }, select: { stage: true, followUpOk: true, closedByName: true } }))).toEqual({ stage: "closed", followUpOk: true, closedByName: "Kim" });
    // En stängd ändring pågår inte längre, och står i revisionsmappen.
    expect(await c.read(async () => (await loadChanges(false)).length)).toBe(0);
    expect((await c.read(() => followUps())).length).toBe(0);
    const files = await c.read(() => exportsFor(on, { lang: "sv", from: addMonths(today, -1), to: today, warnDays: 30, pack: on.pack }));
    const file = files.find((f) => f.name === "Ändringar")!;
    expect(file.rows.map((r) => [r[0], r[1], r[2], r[4], r[6], r[8], r[10], r[12]])).toEqual([["Ä-1", "Ny svets i hall B", "Stängd", "Kim", "Kim", "Sätt upp ett utsug", "Omar", "Ja: Utsuget tar röken"]]);
    for (const r of file.rows) expect(r.length).toBe(file.columns.length);
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "Change" }, orderBy: { seq: "asc" } }));
    expect(log.map((e) => describeEntry(e, auditWords(MESSAGES.sv, "sv", "general")).title).slice(-5)).toEqual([
      "Följde upp ändringen Ä-1 Ny svets i hall B: tillbaka till bedömning", "Bedömde ändringen Ä-1 Ny svets i hall B", "Godkände ändringen Ä-1 Ny svets i hall B",
      "Markerade ändringen Ä-1 Ny svets i hall B som genomförd", "Följde upp och stängde ändringen Ä-1 Ny svets i hall B",
    ]);
  });
});
