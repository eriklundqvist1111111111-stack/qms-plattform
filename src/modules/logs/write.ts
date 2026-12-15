/**
 * Sparar i loggarna: mätpunkterna och mätvärdena. Körs i en ändring (`asUser`, eller `audited` från
 * QR-sidan) för enheten. Ligger för sig, utan något som bara går att köra i appen, så att QR-sidan och demon
 * kan använda det.
 */
import type { Db } from "@/core/audit";
import { todayIso } from "@/core/dates";
import { fmt, type Lang } from "@/core/i18n";
import { messages } from "./messages";
import { limitText, lowerFirst, pointSourceKey, SOURCE, valueText, withinLimits, type PointInput, type ReadingInput } from "./rules";

/** Platsen måste finnas på enheten (spärren ser till att den är på enheten). */
async function placeOf(db: Db, placeId: string): Promise<string | null | "place"> {
  if (!placeId) return null;
  const place = await db.place.findFirst({ where: { id: placeId, active: true }, select: { id: true } });
  return place ? place.id : "place";
}

async function taken(db: Db, name: string, except?: string): Promise<boolean> {
  return !!(await db.logPoint.findFirst({ where: { ...(except ? { id: { not: except } } : {}), name: { equals: name, mode: "insensitive" } }, select: { id: true } }));
}

export async function createPoint(db: Db, input: PointInput): Promise<{ id: string } | "used" | "place"> {
  const placeId = await placeOf(db, input.placeId);
  if (placeId === "place") return "place";
  // Namnet kontrolleras först: ett fel mitt i en ändring avbryter hela ändringen.
  if (await taken(db, input.name)) return "used";
  return db.logPoint.create({ data: { name: input.name, kind: input.kind, measure: input.measure, min: input.min, max: input.max, every: input.every, placeId }, select: { id: true } });
}

/** Ändrar mätpunkten. En ny gräns gäller från nästa mätvärde: de gamla behåller gränsen de mättes mot. */
export async function updatePoint(db: Db, id: string, input: PointInput): Promise<"ok" | "used" | "place" | "gone"> {
  const placeId = await placeOf(db, input.placeId);
  if (placeId === "place") return "place";
  const row = await db.logPoint.findFirst({ where: { id } });
  if (!row) return "gone";
  if (await taken(db, input.name, id)) return "used";
  const next = { name: input.name, kind: input.kind, measure: input.measure, min: input.min, max: input.max, every: input.every, placeId };
  // Det som inte har ändrats sparas inte om.
  if ((Object.keys(next) as (keyof typeof next)[]).every((k) => row[k] === next[k])) return "ok";
  await db.logPoint.update({ where: { id }, data: next });
  return "ok";
}

/** Används inte längre, eller används igen. Mätvärdena ligger kvar. */
export async function setPointActive(db: Db, id: string, active: boolean): Promise<void> {
  await db.logPoint.updateMany({ where: { id, active: !active }, data: { active } });
}

export type ReadingBy = { id: string | null; name: string; lang: Lang };
type Point = { id: string; name: string; measure: string; min: number | null; max: number | null };

/**
 * Sparar ett mätvärde. Utanför gränsen blir det en åtgärd som brådskar, högst en öppen per mätpunkt. Är
 * värdet inom gränsen igen bockas den åtgärden av, med värdet som kommentar. `now` är när värdet mättes,
 * och `clientId` mobilens id för värdet: samma id sparas bara en gång.
 */
export async function addReading(db: Db, by: ReadingBy, point: Point, input: Omit<ReadingInput, "pointId">, source: "app" | "qr", now = new Date(), clientId: string | null = null): Promise<{ id: string; ok: boolean }> {
  const m = messages[by.lang];
  // Samma mätvärde ur mobilens kö en gång till: det som redan är sparat gäller.
  if (clientId) {
    const same = await db.logReading.findFirst({ where: { clientId }, select: { id: true, ok: true } });
    if (same) return same;
  }
  const ok = withinLimits(input.value, point);
  const reading = await db.logReading.create({
    data: {
      pointId: point.id, pointName: point.name, value: input.value, measure: point.measure, min: point.min, max: point.max, ok,
      handled: ok ? "" : input.handled, note: input.note, doneById: by.id, doneByName: by.name, source, measuredAt: now, clientId,
    },
    select: { id: true },
  });
  // Ett värde som kommer in i efterhand (utan täckning) styr inte åtgärden om det redan finns ett nyare.
  if ((await db.logReading.count({ where: { pointId: point.id, measuredAt: { gt: now } } })) > 0) return { id: reading.id, ok };
  const sourceKey = pointSourceKey(point.id);
  const open = await db.action.findFirst({ where: { source: SOURCE, sourceKey, doneAt: null }, select: { id: true } });
  const value = valueText(input.value, point.measure, by.lang);
  if (ok) {
    if (open) await db.action.update({ where: { id: open.id }, data: { doneAt: now, doneById: by.id, doneComment: fmt(m.actionClosed, { value }) } });
  } else if (!open) {
    const due = new Date(now);
    due.setHours(12, 0, 0, 0);
    const why = fmt(m.actionWhy, { value, day: todayIso(now), limit: lowerFirst(limitText(point, point.measure, m, by.lang)), handled: input.handled ? `${input.handled}.` : "" }).trim();
    await db.action.create({ data: { title: fmt(m.actionTitle, { name: point.name }).slice(0, 200), why, source: SOURCE, sourceKey, priority: 1, dueDate: due } });
  }
  return { id: reading.id, ok };
}

/**
 * Sparar flera mätvärden på en gång, i den ordning de kom. Mätpunkterna hämtas här, från enheten: ett
 * värde för en mätpunkt som inte finns eller inte används hoppas över. `placeId` begränsar till platsens
 * mätpunkter (QR-sidan). `now` är när värdena mättes och `clientId` mobilens id för omgången.
 */
export async function addReadings(db: Db, by: ReadingBy, readings: ReadingInput[], source: "app" | "qr", opts: { placeId?: string; now?: Date; clientId?: string | null } = {}): Promise<{ saved: number; out: number }> {
  const points = await db.logPoint.findMany({
    where: { id: { in: readings.map((r) => r.pointId) }, active: true, ...(opts.placeId ? { placeId: opts.placeId } : {}) },
    select: { id: true, name: true, measure: true, min: true, max: true },
  });
  const byId = new Map(points.map((p) => [p.id, p]));
  let saved = 0;
  let out = 0;
  for (const r of readings) {
    const point = byId.get(r.pointId);
    if (!point) continue;
    // Omgångens id och mätpunkten tillsammans är värdets id.
    const res = await addReading(db, by, point, r, source, opts.now, opts.clientId ? `${opts.clientId}:${point.id}` : null);
    saved++;
    if (!res.ok) out++;
  }
  return { saved, out };
}

/** Tar bort ett mätvärde som lagts in fel. Det står kvar i ändringsloggen. */
export async function removeReading(db: Db, id: string): Promise<void> {
  await db.logReading.deleteMany({ where: { id } });
}
