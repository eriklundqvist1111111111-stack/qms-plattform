import { toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { writeSheet, xlsxResponse } from "@/core/excel";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { messages } from "@/modules/year/messages";
import { activityStatus } from "@/modules/year/rules";
import { warnDaysFor } from "@/modules/year/store";

/** Året som Excel-fil (docs/excel.md): aktiviteterna med nästa datum och när de gjordes senast. */
export async function GET() {
  const user = await requireModule("year");
  const m = messages[user.lang];
  const today = todayIso();
  const { list, warnDays } = await withUnit(user.unitId, async () => ({
    warnDays: await warnDaysFor(user.unitId),
    list: await prisma.activity.findMany({
      select: { name: true, intervalMonths: true, nextAt: true, note: true, owner: { select: { name: true } }, completions: { select: { doneAt: true }, orderBy: { doneAt: "desc" }, take: 1 } },
      orderBy: [{ nextAt: "asc" }, { name: "asc" }],
    }),
  }));
  const columns = [
    { title: m.colActivity, width: 40 }, { title: m.intervalMonthsHeader, width: 20 }, { title: m.nextAt, width: 14 }, { title: m.owner, width: 22 },
    { title: m.note, width: 44 }, { title: m.lastDoneHeader, width: 16 }, { title: m.colStatus, width: 16 },
  ];
  const cells = list.map((a) => [a.name, a.intervalMonths, a.nextAt, a.owner?.name ?? null, a.note, a.completions[0]?.doneAt ?? null, activityStatus(toIso(a.nextAt), today, warnDays, m).label]);
  return xlsxResponse(`${user.lang === "en" ? "annual-plan" : "aret"}-${today}.xlsx`, writeSheet(m.title, columns, cells));
}
