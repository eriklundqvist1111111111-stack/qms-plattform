/**
 * Leveranserna ur databasen. Allt går genom spärren (src/core/db.ts), så bara den aktuella enhetens
 * leveranser syns.
 */
import "server-only";
import { prisma } from "@/core/db";
import { byName } from "@/core/sort";
import { LIST_DAYS, QR_MAX_PER_10_MIN, savedChecks, savedReadings, supplierSuggestions, type SavedCheck, type SavedReading } from "./rules";

export type LoadedDelivery = {
  id: string; supplierName: string; subjectKind: string; subjectId: string; what: string; readings: SavedReading[]; checks: SavedCheck[];
  outcome: string; ok: boolean; note: string; placeName: string; by: string; source: string; issue: { kind: string; id: string; label: string } | null; receivedAt: Date;
};

type Row = Awaited<ReturnType<typeof rows>>[number];

function rows(where: object, take?: number) {
  return prisma.delivery.findMany({ where, orderBy: [{ receivedAt: "desc" }, { createdAt: "desc" }], include: { doneBy: { select: { name: true } } }, ...(take ? { take } : {}) });
}

function loaded(d: Row): LoadedDelivery {
  return {
    id: d.id, supplierName: d.supplierName, subjectKind: d.subjectKind, subjectId: d.subjectId, what: d.what, readings: savedReadings(d.readings), checks: savedChecks(d.checks),
    outcome: d.outcome, ok: d.ok, note: d.note, placeName: d.placeName, by: d.doneBy?.name ?? d.doneByName, source: d.source,
    issue: d.issueKind ? { kind: d.issueKind, id: d.issueId, label: d.issueLabel } : null, receivedAt: d.receivedAt,
  };
}

/** När listan, utskriften och underlaget börjar: trettio dagar bakåt. */
export function listSince(now = new Date()): Date {
  return new Date(now.getTime() - LIST_DAYS * 86_400_000);
}

/** Leveranserna sedan en tidpunkt, de senaste först. */
export async function loadDeliveries(since: Date): Promise<LoadedDelivery[]> {
  return (await rows({ receivedAt: { gte: since } })).map(loaded);
}

/** Leveranserna under en period, de äldsta först. Till revisionsmappen. */
export async function deliveriesBetween(range: { gte: Date; lt: Date }): Promise<LoadedDelivery[]> {
  return (await rows({ receivedAt: range })).map(loaded).reverse();
}

export async function loadDelivery(id: string): Promise<LoadedDelivery | null> {
  const d = (await rows({ id }, 1))[0];
  return d ? loaded(d) : null;
}

/** Hur många leveranser som är kontrollerade sedan en tidpunkt, hur många av dem med anmärkning, och om någon finns alls. */
export async function counts(since: Date): Promise<{ n: number; bad: number; any: boolean }> {
  const [n, bad] = await Promise.all([prisma.delivery.count({ where: { receivedAt: { gte: since } } }), prisma.delivery.count({ where: { receivedAt: { gte: since }, ok: false } })]);
  return { n, bad, any: n > 0 || (await prisma.delivery.count()) > 0 };
}

/**
 * Förslag i formuläret: de som har levererat förut (de senaste först), och sedan namnen ur en annan moduls
 * lista (leverantörsregistret, när det är på).
 */
export async function suggestions(register: string[]): Promise<string[]> {
  const recent = await prisma.delivery.findMany({ orderBy: { receivedAt: "desc" }, take: 200, select: { supplierName: true } });
  return supplierSuggestions([...recent.map((r) => r.supplierName), ...register]);
}

/** Platserna på enheten, med vilka som är valda för leveranser. Ingen vald = alla. */
export async function loadPlaces(): Promise<{ id: string; name: string; chosen: boolean }[]> {
  const [places, chosen] = await Promise.all([prisma.place.findMany({ where: { active: true }, select: { id: true, name: true } }), prisma.deliveryPlace.findMany({ select: { placeId: true } })]);
  const set = new Set(chosen.map((c) => c.placeId));
  return byName(places).map((p) => ({ ...p, chosen: set.has(p.id) }));
}

/** Tas leveranser emot på platsen? Ja om den är vald, eller om ingen plats är vald. */
export async function takesDeliveries(placeId: string): Promise<boolean> {
  const chosen = await prisma.deliveryPlace.findMany({ where: { place: { active: true } }, select: { placeId: true } });
  return chosen.length === 0 || chosen.some((c) => c.placeId === placeId);
}

/** Har det kommit in för många leveranser via QR-koden på kort tid? Ett skydd mot att sidan missbrukas. */
export async function tooManyQrDeliveries(now = new Date()): Promise<boolean> {
  return (await prisma.delivery.count({ where: { source: "qr", createdAt: { gte: new Date(now.getTime() - 10 * 60_000) } } })) >= QR_MAX_PER_10_MIN;
}
