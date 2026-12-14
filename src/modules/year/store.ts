/**
 * Året: läser aktiviteterna och räknar ut läget. Allt går genom spärren (src/core/db.ts), så bara den
 * aktuella enhetens aktiviteter syns.
 */
import "server-only";
import { toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import type { YearMessages } from "./messages";
import { activityStatus, type ActivityStatus } from "./rules";

export { warnDaysFor } from "@/core/unit-store";

export type ActivityRow = {
  id: string;
  name: string;
  intervalMonths: number;
  nextAt: string;
  owner: string | null;
  status: ActivityStatus;
};

/** Aktiviteterna, den som ska göras först överst. Med `status` bara de försenade, de som är snart eller de planerade. */
export async function activityRows(warnDays: number, m: YearMessages, status?: string, today = todayIso()): Promise<ActivityRow[]> {
  const list = await prisma.activity.findMany({
    select: { id: true, name: true, intervalMonths: true, nextAt: true, owner: { select: { name: true } } },
    orderBy: [{ nextAt: "asc" }, { name: "asc" }],
  });
  const rows = list.map((a) => {
    const nextAt = toIso(a.nextAt);
    return { id: a.id, name: a.name, intervalMonths: a.intervalMonths, nextAt, owner: a.owner?.name ?? null, status: activityStatus(nextAt, today, warnDays, m) };
  });
  return status === "late" || status === "soon" || status === "planned" ? rows.filter((r) => r.status.kind === status) : rows;
}

/** Hur många aktiviteter som finns, är försenade och ska göras snart. */
export function counts(rows: ActivityRow[]): { all: number; late: number; soon: number; planned: number } {
  const of = (kind: string) => rows.filter((r) => r.status.kind === kind).length;
  return { all: rows.length, late: of("late"), soon: of("soon"), planned: of("planned") };
}
