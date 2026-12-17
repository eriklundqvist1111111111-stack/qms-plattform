/**
 * Ändringshanteringen mot databasen (docs/andringar.md). Allt körs i en ändring (`audited`) för enheten, så
 * att det loggas. Lösenordet vid godkännandet kontrolleras av den som anropar.
 */
import type { Db } from "@/core/audit";
import { fromIso } from "@/core/dates";
import { fmt } from "@/core/i18n";
import type { ChangeMessages } from "./messages";
import { actionKey, changeNo, SOURCE, todosOf, type Assessment } from "./rules";

type By = { id: string; name: string };
export type ProposalInput = { title: string; what: string; why: string; plannedAt: string; responsibleId: string };

/** Nästa löpnummer. Ett räkneverk, så att ett nummer aldrig används två gånger. */
async function nextNumber(db: Db): Promise<number> {
  const counter = await db.changeCounter.findFirst({ select: { id: true } });
  if (counter) return (await db.changeCounter.update({ where: { id: counter.id }, data: { last: { increment: 1 } }, select: { last: true } })).last;
  const highest = await db.change.findFirst({ orderBy: { number: "desc" }, select: { number: true } });
  return (await db.changeCounter.create({ data: { last: (highest?.number ?? 0) + 1 }, select: { last: true } })).last;
}

/** Den som håller i ändringen ska arbeta på enheten (spärren gör att andras inte hittas). */
async function responsible(db: Db, id: string): Promise<string | null | "gone"> {
  if (!id) return null;
  return (await db.user.findFirst({ where: { id, active: true, readLink: null }, select: { id: true } }))?.id ?? "gone";
}

/** Ett nytt förslag. Svarar med ändringens id, eller "user" om den som ska hålla i den inte finns. */
export async function proposeChange(db: Db, input: ProposalInput, by: By): Promise<{ id: string } | "user"> {
  const who = await responsible(db, input.responsibleId);
  if (who === "gone") return "user";
  const row = await db.change.create({
    data: { number: await nextNumber(db), title: input.title, what: input.what, why: input.why, plannedAt: input.plannedAt ? fromIso(input.plannedAt) : null, responsibleId: who, proposedById: by.id, proposedByName: by.name },
    select: { id: true },
  });
  return { id: row.id };
}

/** Ändrar förslaget. Bara innan ändringen är godkänd eller avslagen: en ändrad text ska bedömas om. */
export async function updateProposal(db: Db, id: string, input: ProposalInput): Promise<"ok" | "gone" | "user"> {
  const row = await db.change.findFirst({ where: { id, stage: { in: ["proposed", "assessed"] } }, select: { id: true, stage: true } });
  if (!row) return "gone";
  const who = await responsible(db, input.responsibleId);
  if (who === "gone") return "user";
  // Ändras förslaget efter bedömningen går det tillbaka till bedömning.
  await db.change.update({ where: { id: row.id }, data: { title: input.title, what: input.what, why: input.why, plannedAt: input.plannedAt ? fromIso(input.plannedAt) : null, responsibleId: who, ...(row.stage === "assessed" ? { stage: "proposed" } : {}) } });
  return "ok";
}

/** Sparar bedömningen. Ändringen väntar sedan på godkännande. Går att göra om tills den är godkänd. */
export async function assessChange(db: Db, id: string, assessment: Assessment, riskNote: string, by: By, now = new Date()): Promise<"ok" | "gone"> {
  const n = await db.change.updateMany({ where: { id, stage: { in: ["proposed", "assessed"] } }, data: { assessment, riskNote, assessedByName: by.name, assessedAt: now, stage: "assessed" } });
  return n.count === 1 ? "ok" : "gone";
}

/**
 * En annan ansvarig än den som föreslog godkänner. Då läggs det som behöver göras i handlingsplanen: en åtgärd
 * per Ja i bedömningen, hos den som håller i ändringen. Det kontrolleras här också att det inte är samma person.
 */
export async function approveChange(db: Db, id: string, by: By, m: ChangeMessages, now = new Date()): Promise<"ok" | "gone" | "own"> {
  const row = await db.change.findFirst({ where: { id, stage: "assessed" }, select: { id: true, number: true, title: true, proposedById: true, responsibleId: true, plannedAt: true, assessment: true } });
  if (!row) return "gone";
  if (row.proposedById === by.id) return "own";
  const n = await db.change.updateMany({ where: { id: row.id, stage: "assessed" }, data: { stage: "doing", approvedById: by.id, approvedByName: by.name, approvedAt: now } });
  if (n.count !== 1) return "gone";
  const todos = todosOf((row.assessment ?? {}) as Assessment);
  const words = { no: changeNo(row.number), title: row.title };
  if (todos.length) {
    await db.action.createMany({
      data: todos.map((t) => ({ title: fmt(m.actionTitle, { ...words, todo: t.todo }).slice(0, 200), why: fmt(m.actionWhy, words), source: SOURCE, sourceKey: actionKey(row.id, t.key), priority: 2, responsibleId: row.responsibleId, dueDate: row.plannedAt })),
    });
  }
  return "ok";
}

/** Avslår en ändring som är bedömd. Samma regel som för godkännandet: inte den som föreslog. */
export async function rejectChange(db: Db, id: string, reason: string, by: By, now = new Date()): Promise<"ok" | "gone" | "own"> {
  const row = await db.change.findFirst({ where: { id, stage: "assessed" }, select: { id: true, proposedById: true } });
  if (!row) return "gone";
  if (row.proposedById === by.id) return "own";
  const n = await db.change.updateMany({ where: { id: row.id, stage: "assessed" }, data: { stage: "rejected", rejectedAt: now, rejectReason: reason } });
  return n.count === 1 ? "ok" : "gone";
}

/**
 * Ändringen är genomförd, och får en dag för uppföljning. Bara när allt i handlingsplanen som kom från
 * bedömningen är klart.
 */
export async function markDone(db: Db, id: string, followUpAt: string, by: By, now = new Date()): Promise<"ok" | "gone" | "open-actions"> {
  const row = await db.change.findFirst({ where: { id, stage: "doing" }, select: { id: true } });
  if (!row) return "gone";
  const open = await db.action.count({ where: { source: SOURCE, sourceKey: { startsWith: `${row.id}:` }, doneAt: null } });
  if (open > 0) return "open-actions";
  const n = await db.change.updateMany({ where: { id: row.id, stage: "doing" }, data: { stage: "followup", doneAt: now, doneByName: by.name, followUpAt: fromIso(followUpAt) } });
  return n.count === 1 ? "ok" : "gone";
}

/**
 * Uppföljningen. Blev det som tänkt stängs ändringen. Annars går den tillbaka till bedömning: bedömningen
 * finns kvar att ändra i, och ändringen ska godkännas på nytt.
 */
export async function followUpChange(db: Db, id: string, ok: boolean, note: string, by: By, now = new Date()): Promise<"ok" | "gone"> {
  const data = ok
    ? { stage: "closed", followUpOk: true, followUpNote: note, closedAt: now, closedByName: by.name }
    : { stage: "proposed", followUpOk: false, followUpNote: note, assessedAt: null, approvedById: null, approvedByName: "", approvedAt: null, doneAt: null, doneByName: "", followUpAt: null };
  const n = await db.change.updateMany({ where: { id, stage: "followup" }, data });
  return n.count === 1 ? "ok" : "gone";
}
