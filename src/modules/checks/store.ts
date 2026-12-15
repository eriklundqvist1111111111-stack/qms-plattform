/**
 * Checklistorna: listan, läget och det som går att göra via en plats QR-kod. Allt går genom spärren
 * (src/core/db.ts), så bara den aktuella enhetens checklistor syns.
 */
import "server-only";
import { toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import type { CheckMessages } from "./messages";
import { checkStatus, type CheckStatus } from "./rules";

export { warnDaysFor } from "@/core/unit-store";

export type ChecklistRow = { id: string; name: string; interval: string; nextAt: string; owner: string | null; place: string | null; items: number; status: CheckStatus };

/** De påslagna checklistorna, den som ska göras först överst. */
export async function checklistRows(warnDays: number, m: CheckMessages, today = todayIso()): Promise<ChecklistRow[]> {
  const list = await prisma.checklist.findMany({
    where: { active: true },
    select: { id: true, name: true, interval: true, nextAt: true, items: true, owner: { select: { name: true } }, place: { select: { name: true } } },
    orderBy: [{ nextAt: "asc" }, { name: "asc" }],
  });
  return list.map((c) => {
    const nextAt = toIso(c.nextAt);
    return { id: c.id, name: c.name, interval: c.interval, nextAt, owner: c.owner?.name ?? null, place: c.place?.name ?? null, items: c.items.length, status: checkStatus(nextAt, today, warnDays, m, c.interval) };
  });
}

export function counts(rows: ChecklistRow[]): { all: number; late: number; soon: number; planned: number } {
  const of = (kind: string) => rows.filter((r) => r.status.kind === kind).length;
  return { all: rows.length, late: of("late"), soon: of("soon"), planned: of("planned") };
}

/** Checklistorna som går att göra via platsens QR-kod. Körs inom platsens enhet (`withUnit`). */
export async function qrChecklists(placeId: string) {
  return prisma.checklist.findMany({ where: { placeId, viaQr: true, active: true }, select: { id: true, name: true, note: true, items: true, interval: true, nextAt: true }, orderBy: [{ nextAt: "asc" }, { name: "asc" }] });
}
