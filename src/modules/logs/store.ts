/**
 * Loggarna ur databasen. Allt går genom spärren (src/core/db.ts), så bara den aktuella enhetens mätpunkter
 * och mätvärden syns.
 */
import "server-only";
import { prisma } from "@/core/db";
import { byName } from "@/core/sort";
import { HISTORY, pointSourceKey, pointState, QR_MAX_PER_10_MIN, SOURCE, type PointState } from "./rules";

export type LoadedPoint = {
  id: string; name: string; kind: string; measure: string; min: number | null; max: number | null; every: string; active: boolean;
  placeId: string | null; place: { name: string } | null;
  latest: { value: number; ok: boolean; measuredAt: Date; handled: string } | null;
  state: PointState;
};

/** Mätpunkterna med sitt senaste värde och läget, i bokstavsordning. */
export async function loadPoints(now = new Date(), where: { placeId?: string; active?: boolean } = {}): Promise<LoadedPoint[]> {
  const rows = await prisma.logPoint.findMany({
    where,
    include: { place: { select: { name: true } }, readings: { orderBy: [{ measuredAt: "desc" }, { createdAt: "desc" }], take: 1, select: { value: true, ok: true, measuredAt: true, handled: true } } },
  });
  return byName(rows).map(({ readings, ...p }) => {
    const latest = readings[0] ?? null;
    return { ...p, latest, state: pointState(p.every, latest, now) };
  });
}

/** Summan för de mätpunkter som används. */
export function totals(points: LoadedPoint[]): { points: number; out: number; due: number } {
  const active = points.filter((p) => p.active);
  return { points: active.length, out: active.filter((p) => p.state === "out").length, due: active.filter((p) => p.state === "due" || p.state === "new").length };
}

/** En mätpunkt med de senaste värdena. */
export async function loadPoint(id: string, now = new Date()) {
  const point = (await loadPoints(now, {})).find((p) => p.id === id);
  if (!point) return null;
  const readings = await prisma.logReading.findMany({ where: { pointId: id }, orderBy: [{ measuredAt: "desc" }, { createdAt: "desc" }], take: HISTORY, include: { doneBy: { select: { name: true } } } });
  const action = await prisma.action.findFirst({ where: { source: SOURCE, sourceKey: pointSourceKey(id), doneAt: null }, select: { id: true, title: true } });
  return { point, readings, action };
}

/** De öppna åtgärderna för mätpunkter som är utanför gränsen, per mätpunkt. */
export async function openOut(): Promise<Map<string, { id: string; title: string }>> {
  const actions = await prisma.action.findMany({ where: { source: SOURCE, doneAt: null }, select: { id: true, title: true, sourceKey: true } });
  return new Map(actions.flatMap((a) => (a.sourceKey?.startsWith("point:") ? [[a.sourceKey.slice("point:".length), { id: a.id, title: a.title }] as const] : [])));
}

/** Platserna, till valet på en mätpunkt. */
export async function loadPlaces(): Promise<{ id: string; name: string }[]> {
  return byName(await prisma.place.findMany({ where: { active: true }, select: { id: true, name: true } }));
}

/** Har det kommit in för många mätvärden via QR-koden på kort tid? Ett skydd mot att sidan missbrukas. */
export async function tooManyQrReadings(now = new Date()): Promise<boolean> {
  return (await prisma.logReading.count({ where: { source: "qr", createdAt: { gte: new Date(now.getTime() - 10 * 60_000) } } })) >= QR_MAX_PER_10_MIN;
}

/** Alla mätvärden sedan en tidpunkt, äldst först, per mätpunkt. Till utskriften. */
export async function readingsSince(since: Date) {
  const rows = await prisma.logReading.findMany({ where: { measuredAt: { gte: since } }, orderBy: [{ measuredAt: "asc" }, { createdAt: "asc" }], include: { doneBy: { select: { name: true } } } });
  const byPoint = new Map<string, typeof rows>();
  for (const r of rows) byPoint.set(r.pointId, [...(byPoint.get(r.pointId) ?? []), r]);
  return byPoint;
}
