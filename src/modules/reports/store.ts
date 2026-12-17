/**
 * Ärendena: listan, antalen och spärren mot för många rapporter. Allt går genom spärren (src/core/db.ts),
 * så bara den aktuella enhetens ärenden syns.
 */
import "server-only";
import { prisma } from "@/core/db";
import { FOLLOW_UP_DAYS, MAX_QR_REPORTS_PER_10_MIN, type Status } from "./rules";

export type ReportRow = {
  id: string; number: number; kind: string; customer: string; text: string; placeName: string; responsible: string | null; status: Status; createdAt: Date; photos: number;
  /** Nivån Utökad: klassningen, dagen ärendet ska vara klart, och om det är avfärdat. Tomt när det inte är klassat. */
  eventType: string; severity: string; dueDate: Date | null; dismissed: boolean;
};

const ORDER: Record<Status, number> = { NEW: 0, ONGOING: 1, VERIFY: 2, DONE: 3 };

/** Ärendena, det som väntar på någon först och sedan de nyaste. `status`: "open" (allt som inte är klart) eller ett läge. */
export async function reportRows(status: "open" | "all" | Status = "open", take = 200): Promise<ReportRow[]> {
  const list = await prisma.report.findMany({
    where: status === "all" ? {} : status === "open" ? { status: { not: "DONE" } } : { status },
    select: { id: true, number: true, kind: true, customer: true, text: true, placeName: true, status: true, createdAt: true, eventType: true, severity: true, dueDate: true, dismissedAt: true, responsible: { select: { name: true } }, _count: { select: { photos: true } } },
    orderBy: { number: "desc" },
    take,
  });
  return list
    .map((r) => ({ id: r.id, number: r.number, kind: r.kind, customer: r.customer, text: r.text, placeName: r.placeName, responsible: r.responsible?.name ?? null, status: r.status as Status, createdAt: r.createdAt, eventType: r.eventType, severity: r.severity, dueDate: r.dueDate, dismissed: r.dismissedAt !== null, photos: r._count.photos }))
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || b.number - a.number);
}

export async function reportCounts(): Promise<Record<Status, number> & { open: number }> {
  const groups = await prisma.report.groupBy({ by: ["status"], _count: { _all: true } });
  const n = { NEW: 0, ONGOING: 0, VERIFY: 0, DONE: 0 } as Record<Status, number>;
  for (const g of groups) n[g.status as Status] = g._count._all;
  return { ...n, open: n.NEW + n.ONGOING + n.VERIFY };
}

/** Enhetens inställningar för avvikelser. Finns ingen rad gäller förvalen. */
export async function reportSettings(): Promise<{ verifyByOther: boolean; followUpDays: number }> {
  const row = await prisma.reportSettings.findFirst({ select: { verifyByOther: true, followUpDays: true } });
  return { verifyByOther: row?.verifyByOther ?? false, followUpDays: row?.followUpDays ?? FOLLOW_UP_DAYS };
}

/** Har det kommit in orimligt många rapporter via QR den senaste stunden? */
export async function tooManyQrReports(now = new Date()): Promise<boolean> {
  const since = new Date(now.getTime() - 10 * 60_000);
  return (await prisma.report.count({ where: { source: "qr", createdAt: { gte: since } } })) >= MAX_QR_REPORTS_PER_10_MIN;
}
