import { describe, expect, it } from "vitest";
import { addPerson } from "../accounts";
import { audited, type Actor } from "../audit";
import { describe as describeEntry } from "../audit-text";
import { addMonths, fromIso, todayIso } from "../dates";
import { prisma } from "../db";
import { MESSAGES } from "../i18n";
import { unscoped, withUnit } from "../scope";
import { auditWords } from "../../modules/audit-words";
import { acknowledge, acknowledgeFor, ackState, removeAck, setMustRead, toAcknowledge } from "../../modules/documents/acks";
import { exportsFor } from "../../modules/hook-registry";
import { setUpCompany } from "../../packs/setup";

// Kvittens på lästa dokument mot databasen (docs/dokument.md): vem som har kvitterat den gällande versionen, att
// en ny version ska kvitteras på nytt, inskrivna namn, revisionsmappen, ändringsloggen och spärren mellan enheter.
// Körs med `npm run test:db`.
const stamp = Date.now();
const actor: Actor = { id: null, name: "Test", email: null };
const today = todayIso();

async function company(name: string) {
  const made = await setUpCompany({ company: `${name} ${stamp}`, unit: "Enheten", name: "Rut", email: `${name.toLowerCase()}-${stamp}@test.invalid`, pack: "general" });
  if (!made.ok) throw new Error(made.error);
  const row = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: made.companyId } }));
  const run = <T>(fn: Parameters<typeof audited<T>>[1]) => withUnit(made.unitId, () => audited(actor, fn));
  const person = async (n: string, role: "STAFF" | "READER") => {
    const added = await addPerson(actor, made.unitId, { name: n, email: `${n.toLowerCase()}-${name.toLowerCase()}-${stamp}@test.invalid`, role });
    if (!added.ok) throw new Error(added.error);
    return { id: added.userId, name: n };
  };
  const admin = await withUnit(made.unitId, () => prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } }));
  const doc = await run(async (db) => {
    const area = await db.documentArea.findFirstOrThrow();
    const type = await db.documentType.findFirstOrThrow();
    const d = await db.document.create({ data: { code: "RUT-1", title: "Rutin för hämtning", areaId: area.id, typeId: type.id } });
    const v = await db.documentVersion.create({ data: { documentId: d.id, version: "1", validMonths: 12, signedAt: fromIso("2026-06-01"), reviewAt: fromIso("2027-06-01") } });
    return { id: d.id, versionId: v.id };
  });
  return { ...made, row, run, person, rut: { id: admin.id, name: admin.name }, doc };
}

describe("kvittens på att ett dokument är läst", () => {
  it("var och en kvitterar den gällande versionen, och en ny version ska kvitteras på nytt", async () => {
    const c = await company("Kvitt1");
    const kim = await c.person("Kim", "STAFF");
    const reader = await c.person("Revisorn", "READER");
    const mine = (id: string) => withUnit(c.unitId, () => toAcknowledge(id));
    // Från början ska inget kvitteras, och det går inte att kvittera.
    expect(await mine(kim.id)).toEqual([]);
    expect(await c.run((db) => acknowledge(db, c.doc.id, kim))).toBe("gone");

    await c.run((db) => setMustRead(db, c.doc.id, true));
    expect(await mine(kim.id)).toEqual([{ id: c.doc.id, code: "RUT-1", title: "Rutin för hämtning", before: null }]);
    // Läsaren räknas inte bland dem som ska kvittera, och får det inte bland det som ska göras.
    expect(await mine(reader.id)).toEqual([]);
    expect(await withUnit(c.unitId, () => ackState(c.doc.versionId))).toMatchObject({ done: [], missing: ["Kim", "Rut"], users: { done: 0, total: 2 } });

    expect(await c.run((db) => acknowledge(db, c.doc.id, kim))).toBe("ok");
    // En gång till ger ingen ny rad.
    expect(await c.run((db) => acknowledge(db, c.doc.id, kim))).toBe("ok");
    expect(await mine(kim.id)).toEqual([]);
    expect(await mine(c.rut.id)).toHaveLength(1);
    // Någon utan inloggning skrivs in med namn, en gång per version.
    expect(await c.run((db) => acknowledgeFor(db, c.doc.id, "Omar Said", "Rut"))).toBe("ok");
    expect(await c.run((db) => acknowledgeFor(db, c.doc.id, "omar said", "Rut"))).toBe("has");
    const state = await withUnit(c.unitId, () => ackState(c.doc.versionId));
    expect(state.done.map((a) => [a.name, a.how])).toEqual([["Omar Said", "paper"], ["Kim", "app"]]);
    expect([state.missing, state.users]).toEqual([["Rut"], { done: 1, total: 2 }]);

    // En ny version: den förra är ersatt, och alla ska kvittera på nytt. De gamla kvittenserna ligger kvar.
    const v2 = await c.run(async (db) => {
      await db.documentVersion.update({ where: { id: c.doc.versionId }, data: { obsoleteAt: fromIso(today) } });
      return db.documentVersion.create({ data: { documentId: c.doc.id, version: "2", validMonths: 12, signedAt: fromIso(today), reviewAt: fromIso(addMonths(today, 12)) } });
    });
    expect(await mine(kim.id)).toHaveLength(1);
    expect(await withUnit(c.unitId, () => ackState(v2.id))).toMatchObject({ done: [], users: { done: 0, total: 2 } });
    expect(await withUnit(c.unitId, () => prisma.documentAck.count())).toBe(2);
    expect(await c.run((db) => acknowledge(db, c.doc.id, kim))).toBe("ok");
    expect((await withUnit(c.unitId, () => prisma.documentAck.findMany({ where: { userId: kim.id }, orderBy: { createdAt: "asc" } }))).map((a) => a.label)).toEqual(["RUT-1 v1", "RUT-1 v2"]);

    // Bara en inskriven kvittens går att ta bort.
    const [paper, own] = await withUnit(c.unitId, async () => [await prisma.documentAck.findFirstOrThrow({ where: { how: "paper" } }), await prisma.documentAck.findFirstOrThrow({ where: { how: "app" } })]);
    await c.run((db) => removeAck(db, own!.id));
    await c.run((db) => removeAck(db, paper!.id));
    expect(await withUnit(c.unitId, () => prisma.documentAck.count())).toBe(2);

    // Revisionsmappen och ändringsloggen.
    const files = await withUnit(c.unitId, () => exportsFor(c.row, { lang: "sv", from: addMonths(today, -1), to: today, warnDays: 30, pack: c.row.pack }));
    const file = files.find((f) => f.name === "Kvittenser")!;
    expect(file.rows.map((r) => [r[1], r[2], r[3], r[4]])).toEqual([["RUT-1 v1", "Rutin för hämtning", "Kim", "Kvitterade själv"], ["RUT-1 v2", "Rutin för hämtning", "Kim", "Kvitterade själv"]]);
    for (const r of file.rows) expect(r.length).toBe(file.columns.length);
    const log = await unscoped(() => prisma.auditLog.findMany({ where: { companyId: c.companyId, tableName: "DocumentAck" }, orderBy: { seq: "asc" } }));
    expect(log.map((e) => describeEntry(e, auditWords(MESSAGES.sv, "sv", "general")).title)).toEqual([
      "Kim kvitterade RUT-1 v1", "Skrev in att Omar Said har läst RUT-1 v1", "Kim kvitterade RUT-1 v2", "Tog bort kvittensen för Omar Said på RUT-1 v1",
    ]);

    // Slutar dokumentet kräva kvittens har ingen något att kvittera, men det som är kvitterat står kvar.
    await c.run((db) => setMustRead(db, c.doc.id, false));
    expect(await mine(c.rut.id)).toEqual([]);
    expect(await withUnit(c.unitId, () => prisma.documentAck.count())).toBe(2);
  });

  it("en annan enhet kan varken se eller kvittera dokumentet", async () => {
    const c = await company("Kvitt2");
    const other = await company("Kvitt3");
    await c.run((db) => setMustRead(db, c.doc.id, true));
    expect(await other.run((db) => acknowledge(db, c.doc.id, other.rut))).toBe("gone");
    expect(await other.run((db) => acknowledgeFor(db, c.doc.id, "Någon", "Eva"))).toBe("gone");
    await other.run((db) => setMustRead(db, c.doc.id, false));
    expect((await withUnit(c.unitId, () => prisma.document.findFirstOrThrow())).mustRead).toBe(true);
    expect(await withUnit(other.unitId, () => toAcknowledge(other.rut.id))).toEqual([]);
    // Sist: dokumentet slutar kräva kvittens, så att det inte står kvar som något att göra.
    await c.run((db) => setMustRead(db, c.doc.id, false));
  });
});
