/**
 * Sparar i leveranserna. Körs i en ändring (`asUser`, eller `audited` från QR-sidan) för enheten. Ligger för
 * sig, utan något som bara går att köra i appen, så att QR-sidan och demon kan använda det.
 */
import { randomUUID } from "node:crypto";
import type { Db } from "@/core/audit";
import { fmt, type Lang } from "@/core/i18n";
import type { Issue, IssueRef, SubjectRef } from "../hooks";
import { messages } from "./messages";
import { isOk, issueText, SOURCE, type DeliveryInput } from "./rules";

/** Nyckeln för åtgärden som en leverans med anmärkning blir, när ingen modul tar emot den. */
export function deliverySourceKey(id: string): string {
  return `delivery:${id}`;
}

export type DeliveryOpts = {
  by: { id: string | null; name: string };
  lang: Lang;
  source: "app" | "qr";
  place: { id: string; name: string } | null;
  /** Leverantören i en annan modul, om namnet finns där. */
  subject: SubjectRef | null;
  /** Modulen som tar emot brister (avvikelserna), om någon är på. Annars blir anmärkningen en åtgärd. */
  receive: ((db: Db, issue: Issue, lang: Lang) => Promise<IssueRef>) | null;
  /** När leveransen togs emot. */
  now?: Date;
  /** Mobilens id för leveransen: samma id sparas bara en gång. */
  clientId?: string | null;
};

/**
 * Sparar leveransen i en och samma ändring. Stämde något inte blir det ett ärende (om en modul tar emot),
 * som gäller leverantören när den finns i registret, eller annars en åtgärd i handlingsplanen.
 */
export async function addDelivery(db: Db, input: DeliveryInput, o: DeliveryOpts): Promise<{ id: string; ok: boolean; issue: IssueRef | null }> {
  const m = messages[o.lang];
  // Samma leverans ur mobilens kö en gång till: det som redan är sparat gäller.
  if (o.clientId) {
    const same = await db.delivery.findFirst({ where: { clientId: o.clientId }, select: { id: true, ok: true, issueKind: true, issueId: true, issueLabel: true } });
    if (same) return { id: same.id, ok: same.ok, issue: same.issueKind ? { kind: same.issueKind, id: same.issueId, label: same.issueLabel } : null };
  }
  const now = o.now ?? new Date();
  const ok = isOk(input);
  // Id:t bestäms här, så att åtgärden kan peka på leveransen och allt sparas med en rad var.
  const id = randomUUID();
  let issue: IssueRef | null = null;
  if (!ok) {
    const text = issueText(input, m, o.lang);
    if (o.receive) {
      issue = await o.receive(db, { text, place: o.place, reporterName: o.by.name, source: o.source, photos: [], subject: o.subject }, o.lang);
    } else {
      const action = await db.action.create({ data: { title: fmt(m.actionTitle, { supplier: input.supplier }).slice(0, 200), why: text, source: SOURCE, sourceKey: deliverySourceKey(id) }, select: { id: true } });
      issue = { kind: "action", id: action.id, label: m.actionLabel };
    }
  }
  await db.delivery.create({
    data: {
      id, supplierName: input.supplier, subjectKind: o.subject?.kind ?? "", subjectId: o.subject?.id ?? "", what: input.what,
      readings: input.readings, checks: input.checks, outcome: input.outcome, ok, note: input.note,
      placeId: o.place?.id ?? null, placeName: o.place?.name ?? "", doneById: o.by.id, doneByName: o.by.name, source: o.source, clientId: o.clientId ?? null,
      issueKind: issue?.kind ?? "", issueId: issue?.id ?? "", issueLabel: issue?.label ?? "", receivedAt: now,
    },
  });
  return { id, ok, issue };
}

/**
 * Tar bort en leverans som lagts in fel. Den står kvar i ändringsloggen. Åtgärden den blev tas bort om den
 * är öppen; ett ärende i en annan modul ligger kvar och stängs där.
 */
export async function removeDelivery(db: Db, id: string): Promise<void> {
  const n = await db.delivery.deleteMany({ where: { id } });
  if (n.count) await db.action.deleteMany({ where: { source: SOURCE, sourceKey: deliverySourceKey(id), doneAt: null } });
}

/**
 * Platserna där leveranser tas emot via QR-koden. Bara det som ändras sparas. En plats som inte finns på
 * enheten (eller inte används) hoppas över. Inga platser = alla.
 */
export async function setPlaces(db: Db, placeIds: string[]): Promise<void> {
  const places = await db.place.findMany({ where: { id: { in: placeIds }, active: true }, select: { id: true, name: true } });
  const now = await db.deliveryPlace.findMany({ select: { id: true, placeId: true } });
  const keep = new Set(places.map((p) => p.id));
  const gone = now.filter((r) => !keep.has(r.placeId)).map((r) => r.id);
  if (gone.length) await db.deliveryPlace.deleteMany({ where: { id: { in: gone } } });
  const have = new Set(now.map((r) => r.placeId));
  const add = places.filter((p) => !have.has(p.id));
  if (add.length) await db.deliveryPlace.createMany({ data: add.map((p) => ({ placeId: p.id, placeName: p.name })) });
}
