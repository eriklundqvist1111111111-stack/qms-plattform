/**
 * Sparar i modulen: händelserna, stegen i ett ärende som utreds, och planen. Körs i en ändring (`asUser`,
 * eller `audited` från QR-sidan) för enheten. Ligger för sig, utan något som bara går att köra i appen.
 */
import type { Db } from "@/core/audit";
import { fromIso } from "@/core/dates";
import { fmt, type Lang } from "@/core/i18n";
import type { PlanPart } from "./content";
import { messages } from "./messages";
import { canAdopt, caseSourceKey, mustInvestigate, SOURCE, type InvestigateInput } from "./rules";

export type NewCase = {
  text: string;
  serious: boolean;
  byStaff: boolean;
  place: { id: string; name: string } | null;
  by: { id: string | null; name: string };
  source: "app" | "qr";
  /** Mobilens id för rapporten: samma id sparas bara en gång. */
  clientId?: string | null;
  now?: Date;
};

/**
 * Nästa löpnummer i enheten. Räkneverket räknas upp i samma ändring som ärendet sparas, så två samtidiga
 * rapporter får olika nummer, och ett nummer återanvänds aldrig även om ärendet tas bort.
 */
async function nextNumber(db: Db): Promise<number> {
  const counter = await db.abuseCounter.findFirst({ select: { id: true } });
  if (counter) return (await db.abuseCounter.update({ where: { id: counter.id }, data: { last: { increment: 1 } }, select: { last: true } })).last;
  return (await db.abuseCounter.create({ data: { last: 1 }, select: { last: true } })).last;
}

/** Sparar en rapporterad händelse. Samma `clientId` en gång till ger det ärende som redan finns. */
export async function createCase(db: Db, c: NewCase): Promise<{ id: string; number: number; must: boolean }> {
  if (c.clientId) {
    const same = await db.abuseCase.findFirst({ where: { clientId: c.clientId }, select: { id: true, number: true, serious: true, byStaff: true } });
    if (same) return { id: same.id, number: same.number, must: mustInvestigate(same) };
  }
  const now = c.now ?? new Date();
  const row = await db.abuseCase.create({
    data: {
      number: await nextNumber(db), text: c.text, serious: c.serious, byStaff: c.byStaff, placeId: c.place?.id ?? null, placeName: c.place?.name ?? "",
      reporterId: c.by.id, reporterName: c.by.name, source: c.source, clientId: c.clientId ?? null, dueFrom: now, createdAt: now,
    },
    select: { id: true, number: true },
  });
  return { ...row, must: c.serious || c.byStaff };
}

type By = { id: string; name: string };

/** Rektorn bedömer att händelsen är allvarlig eller upprepad: den ska då anmälas och utredas. Tiderna räknas härifrån. */
export async function escalateCase(db: Db, id: string, now = new Date()): Promise<void> {
  await db.abuseCase.updateMany({ where: { id, closedAt: null, serious: false }, data: { serious: true, dueFrom: now } });
}

/** En händelse som inte ska utredas: vad personalen gjorde. Ärendet avslutas. */
export async function handleCase(db: Db, by: By, id: string, handled: string, now = new Date()): Promise<"ok" | "gone"> {
  const n = await db.abuseCase.updateMany({ where: { id, closedAt: null, serious: false, byStaff: false }, data: { handled, closedAt: now, closedById: by.id, closedByName: by.name } });
  return n.count ? "ok" : "gone";
}

/** Dagen då rektorn anmälde till huvudmannen. */
export async function notifyPrincipal(db: Db, id: string, day: string): Promise<"ok" | "gone"> {
  const n = await db.abuseCase.updateMany({ where: { id, closedAt: null, principalAt: null, OR: [{ serious: true }, { byStaff: true }] }, data: { principalAt: fromIso(day) } });
  return n.count ? "ok" : "gone";
}

/**
 * Utredningen och åtgärderna. Åtgärderna till handlingsplanen läggs in en gång: sparas utredningen om byts
 * de öppna ut mot de nya, och de som redan är klara ligger kvar.
 */
export async function saveInvestigation(db: Db, id: string, input: InvestigateInput, lang: Lang, now = new Date()): Promise<"ok" | "gone"> {
  const row = await db.abuseCase.findFirst({ where: { id, closedAt: null, principalAt: { not: null } }, select: { id: true, number: true, investigatedAt: true } });
  if (!row) return "gone";
  await db.abuseCase.update({ where: { id }, data: { investigation: input.investigation, found: input.found, measures: input.measures, investigatedAt: row.investigatedAt ?? now } });
  const sourceKey = caseSourceKey(id);
  await db.action.deleteMany({ where: { source: SOURCE, sourceKey, doneAt: null } });
  if (input.actions.length) {
    const why = fmt(messages[lang].actionWhy, { n: row.number });
    await db.action.createMany({ data: input.actions.map((title) => ({ title, why, source: SOURCE, sourceKey })) });
  }
  return "ok";
}

/** Uppföljningen: hur det har blivit. Ärendet avslutas. */
export async function followUpCase(db: Db, by: By, id: string, followUp: string, now = new Date()): Promise<"ok" | "gone"> {
  const n = await db.abuseCase.updateMany({ where: { id, closedAt: null, investigatedAt: { not: null } }, data: { followUp, closedAt: now, closedById: by.id, closedByName: by.name } });
  return n.count ? "ok" : "gone";
}

/** Tar bort ett ärende som lagts in fel, och dess öppna åtgärder. Det står kvar i ändringsloggen. */
export async function removeCase(db: Db, id: string): Promise<void> {
  const n = await db.abuseCase.deleteMany({ where: { id } });
  if (n.count) await db.action.deleteMany({ where: { source: SOURCE, sourceKey: caseSourceKey(id), doneAt: null } });
}

// ---- Planen ----

/** Sparar en del av planen. En fastställd plan måste öppnas först. Samma text och läge sparas inte om. */
export async function savePlanPart(db: Db, parts: PlanPart[], input: { key: string; text: string; done: boolean }): Promise<"ok" | "unknown" | "locked"> {
  if (!parts.some((p) => p.key === input.key)) return "unknown";
  const plan = await db.abusePlan.findFirst();
  if (plan?.adoptedAt) return "locked";
  const before = (plan?.content ?? {}) as Record<string, string>;
  const done = new Set(plan?.doneParts ?? []);
  if (input.done) done.add(input.key);
  else done.delete(input.key);
  // Delarna sparas i planens ordning, så att listan ser likadan ut hur man än kom dit.
  const doneParts = parts.map((p) => p.key).filter((k) => done.has(k));
  if (!plan) await db.abusePlan.create({ data: { content: { [input.key]: input.text }, doneParts } });
  else if (before[input.key] !== input.text || doneParts.join() !== plan.doneParts.join()) await db.abusePlan.update({ where: { id: plan.id }, data: { content: { ...before, [input.key]: input.text }, doneParts } });
  return "ok";
}

/** Fastställer planen. Alla delar ska vara klara. */
export async function adoptPlan(db: Db, by: By, parts: PlanPart[], now = new Date()): Promise<"ok" | "parts"> {
  const plan = await db.abusePlan.findFirst();
  if (!plan || !canAdopt(parts, plan.doneParts)) return "parts";
  if (!plan.adoptedAt) await db.abusePlan.update({ where: { id: plan.id }, data: { adoptedAt: now, adoptedById: by.id, adoptedByName: by.name } });
  return "ok";
}

/**
 * Öppnar planen för nästa år. Texterna står kvar som en början, men varje del ska gås igenom och markeras
 * som klar på nytt: det är en ny plan.
 */
export async function reopenPlan(db: Db): Promise<void> {
  await db.abusePlan.updateMany({ where: { adoptedAt: { not: null } }, data: { adoptedAt: null, adoptedById: null, adoptedByName: "", doneParts: [] } });
}
