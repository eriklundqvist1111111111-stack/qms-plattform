/** Det Året hakar in i grunden: översikten, menyn, ändringsloggen och demon. */
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { fromIso, toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { formatDay } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { messages } from "./messages";
import { activityStatus, intervalLabel } from "./rules";
import { demo } from "./setup";
import { activityRows, counts, warnDaysFor } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Meningen och fälten i ändringsloggen för modulens två tabeller. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const r = op === "DELETE" ? o : n;
  const ctx = obj(entry.context);
  const labels = { name: m.name, intervalMonths: m.interval, nextAt: m.nextAt, owner: m.owner, note: m.note, doneAt: m.doneAt, user: m.colBy };
  const show = (field: string, value: unknown) =>
    field === "intervalMonths" && typeof value === "number" ? intervalLabel(value, m) : ["nextAt", "doneAt"].includes(field) && typeof value === "string" ? value.slice(0, 10) : undefined;
  switch (entry.tableName) {
    case "Activity": {
      // När aktiviteten markeras som gjord flyttas bara nästa datum.
      const onlyNext = op === "UPDATE" && o.name === n.name && o.intervalMonths === n.intervalMonths && o.ownerId === n.ownerId && o.note === n.note;
      const title = op === "INSERT" ? fmt(m.auditAdded, { name: s(r.name) }) : op === "DELETE" ? fmt(m.auditRemoved, { name: s(r.name) }) : fmt(onlyNext ? m.auditMoved : m.auditChanged, { name: s(n.name) });
      return {
        title, labels, show,
        hidden: ["ownerId", "updatedAt", ...(op === "UPDATE" ? [] : ["name"])],
        before: op === "UPDATE" ? { owner: ctx.oldOwner } : { owner: ctx.owner },
        after: { owner: ctx.owner },
      };
    }
    case "ActivityCompletion": {
      const name = s(ctx.activity) || m.auditDeleted;
      return {
        title: fmt(op === "DELETE" ? m.auditDoneRemoved : m.auditDone, { name }),
        labels, show,
        hidden: ["activityId", "userId"],
        before: { user: ctx.user },
        after: { user: ctx.user },
      };
    }
    default:
      return null;
  }
}

export const hooks: ModuleHooks = {
  /** Försenade aktiviteter hör hemma överst på översikten. */
  async todo({ user, lang, now }) {
    const m = messages[lang];
    const rows = await withUnit(user.unitId, async () => activityRows(await warnDaysFor(user.unitId), m, "late"));
    const first = rows[0];
    if (!first) return [];
    if (rows.length === 1) {
      return [{ key: `year-${first.id}`, title: fmt(m.todoOne, { name: first.name }), text: fmt(m.todoOneText, { day: formatDay(fromIso(first.nextAt), now, lang) }), href: `/year/${first.id}`, urgent: true }];
    }
    return [{ key: "year-late", title: fmt(m.todoMany, { n: rows.length }), text: `${rows.slice(0, 3).map((r) => r.name).join(", ")}${rows.length > 3 ? " …" : ""}`, href: "/year?status=late", urgent: true }];
  },

  async badge({ user, lang }) {
    const m = messages[lang];
    const late = await withUnit(user.unitId, async () => counts(await activityRows(await warnDaysFor(user.unitId), m)).late);
    return late ? { count: late, label: m.badgeLate, hot: true } : null;
  },

  /** Året på översikten: det försenade och det närmaste, högst fem rader. */
  async section({ user, lang, now }) {
    const m = messages[lang];
    const rows = (await withUnit(user.unitId, async () => activityRows(await warnDaysFor(user.unitId), m))).slice(0, 5);
    return (
      <section aria-labelledby="year-upcoming" className="card flex min-w-0 flex-col gap-4 p-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="year-upcoming" className="h2">{m.sectionTitle}</h2>
          <Link href="/year" className="text-sm font-semibold text-brand-text underline hover:text-brand-deep">{m.showAll}</Link>
        </div>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">{m.sectionEmpty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm leading-5 md:min-w-[560px]">
              <thead>
                <tr className="bg-fade-soft text-left text-brand-deep">
                  <th className="rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.colActivity}</th>
                  <th className="hidden px-2 py-2.5 font-semibold md:table-cell md:px-3">{m.colOwner}</th>
                  <th className="px-2 py-2.5 font-semibold md:px-3">{m.colNext}</th>
                  <th className="rounded-r-xl px-2 py-2.5 font-semibold md:px-3">{m.colStatus}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-line first:border-t-0">
                    <td className="px-2 py-3.5 md:px-3">
                      <Link href={`/year/${r.id}`} className="block font-semibold hover:underline">{r.name}</Link>
                      <small className="text-xs text-muted">{intervalLabel(r.intervalMonths, m)}</small>
                      <small className="block text-xs text-muted md:hidden">{r.owner ?? m.noOwner}</small>
                    </td>
                    <td className="hidden px-2 py-3.5 md:table-cell md:px-3">{r.owner ?? m.noOwner}</td>
                    <td className="px-2 py-3.5 whitespace-nowrap md:px-3">{formatDay(fromIso(r.nextAt), now, lang)}</td>
                    <td className="px-2 py-3.5 md:px-3"><Chip tone={r.status.tone}>{r.status.label}</Chip></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  },

  /** Aktiviteterna till påminnelserna, till den som ansvarar. */
  async due(lang) {
    const m = messages[lang];
    const list = await prisma.activity.findMany({ select: { id: true, name: true, nextAt: true, ownerId: true } });
    return list.map((a) => ({ key: `activity:${a.id}`, ownerId: a.ownerId, title: a.name, due: toIso(a.nextAt), source: m.title }));
  },

  audit,

  /** Guiden kan se om det finns något inlagt. */
  async facts() {
    return (await prisma.activity.count()) > 0 ? ["year.any"] : [];
  },

  /** Underlaget till kravlistorna: att det som återkommer är planerat, med när och vem. */
  async evidence({ lang, warnDays }) {
    const m = messages[lang];
    const c = counts(await activityRows(warnDays, m));
    if (c.all === 0) return [ev("year.activities", "missing", m.evNone, "/year")];
    return [c.late ? ev("year.activities", "review", fmt(m.evLate, { n: c.all, late: c.late }), "/year") : ev("year.activities", "ok", fmt(m.evOk, { n: c.all }), "/year")];
  },

  /** Revisionsmappen: aktiviteterna med nästa datum, och det som gjordes under perioden. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const today = todayIso();
    const [list, done] = await Promise.all([
      prisma.activity.findMany({ select: { name: true, intervalMonths: true, nextAt: true, note: true, owner: { select: { name: true } }, completions: { select: { doneAt: true }, orderBy: { doneAt: "desc" }, take: 1 } }, orderBy: [{ nextAt: "asc" }, { name: "asc" }] }),
      prisma.activityCompletion.findMany({ where: { doneAt: exportRange(ctx) }, orderBy: { doneAt: "asc" }, select: { doneAt: true, note: true, activity: { select: { name: true } }, user: { select: { name: true } } } }),
    ]);
    return [
      {
        name: m.exFile,
        columns: [{ title: m.colActivity, width: 40 }, { title: m.intervalMonthsHeader, width: 20 }, { title: m.nextAt, width: 14 }, { title: m.owner, width: 22 }, { title: m.note, width: 44 }, { title: m.lastDoneHeader, width: 16 }, { title: m.colStatus, width: 16 }],
        rows: list.map((a) => [a.name, a.intervalMonths, a.nextAt, a.owner?.name ?? null, a.note, a.completions[0]?.doneAt ?? null, activityStatus(toIso(a.nextAt), today, ctx.warnDays, m).label]),
      },
      { name: m.exFileDone, columns: exportColumns(m.exColsDone, [13, 40, 22, 60]), rows: done.map((c) => [c.doneAt, c.activity.name, c.user?.name ?? null, c.note || null]) },
    ];
  },

  demo,
};
