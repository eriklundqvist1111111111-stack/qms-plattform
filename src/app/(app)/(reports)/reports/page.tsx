import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isExtended } from "@/core/levels";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { sortByKey } from "@/modules/reports/content-for";
import { messages } from "@/modules/reports/messages";
import { eventTypeLabel, excerpt, isLate, severityLabel, severityTone, statusLabel, statusTone, type Status } from "@/modules/reports/rules";
import { reportCounts, reportRows } from "@/modules/reports/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

const FILTERS = ["open", "new", "ongoing", "verify", "done"] as const;
type Filter = (typeof FILTERS)[number];
const STATUS_OF: Record<Filter, "open" | Status> = { open: "open", new: "NEW", ongoing: "ONGOING", verify: "VERIFY", done: "DONE" };

/** Ärendena: det som väntar på någon först. */
export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requireModule("reports");
  const { lang } = await getT();
  const m = messages[lang];
  const sp = await searchParams;
  const filter: Filter = FILTERS.includes(sp.status as Filter) ? (sp.status as Filter) : "open";
  const now = new Date();
  const today = todayIso(now);
  const extended = isExtended(user, "reports");
  const { rows, n } = await withUnit(user.unitId, async () => ({ rows: await reportRows(STATUS_OF[filter]), n: await reportCounts() }));
  const labels: Record<Filter, string> = { open: m.filterOpen, new: m.filterNew, ongoing: m.filterOngoing, verify: m.filterVerify, done: m.filterDone };
  const number: Record<Filter, number> = { open: n.open, new: n.NEW, ongoing: n.ONGOING, verify: n.VERIFY, done: n.DONE };
  const any = n.open + n.DONE > 0;

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={n.open ? fmt(m.summary, { open: n.open, fresh: n.NEW, verify: n.VERIFY }) : m.summaryNone}>
        {isAdmin(user.role) && <Link href="/reports/settings" className="btn-on-fade">{m.settingsLink}</Link>}
        {canWrite(user.role) && <Link href="/reports/new?kind=complaint" className="btn-on-fade">{m.newComplaint}</Link>}
        {canWrite(user.role) && <Link href="/reports/new" className="btn-light">{m.newReport}</Link>}
      </Hero>

      <nav aria-label={m.show} className="no-print flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const on = f === filter;
          return (
            <Link
              key={f}
              href={f === "open" ? "/reports" : `/reports?status=${f}`}
              aria-current={on ? "page" : undefined}
              className={`flex min-h-12 items-center rounded-full border px-4 text-sm font-semibold ${on ? "bg-fade shadow-brand on-fade border-transparent text-on-brand" : "border-control bg-card text-ink hover:bg-surface-2"}`}
            >
              {labels[f]} ({number[f]})
            </Link>
          );
        })}
      </nav>

      <section className="card p-6">
        {rows.length === 0 ? (
          <p className="py-4 text-center text-muted">{any ? m.empty : m.emptyStart}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm leading-5 md:min-w-[640px]">
              <thead>
                <tr className="bg-fade-soft text-left text-brand-deep">
                  <th className="rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.colCase}</th>
                  <th className="hidden px-2 py-2.5 font-semibold md:table-cell md:px-3">{m.colPlace}</th>
                  <th className="hidden px-2 py-2.5 font-semibold md:table-cell md:px-3">{m.colResponsible}</th>
                  <th className="px-2 py-2.5 font-semibold md:px-3">{m.colCame}</th>
                  <th className="rounded-r-xl px-2 py-2.5 font-semibold md:px-3">{m.colStatus}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-line first:border-t-0">
                    <td className="px-2 py-3.5 md:px-3">
                      <Link href={`/reports/${r.id}`} className="block font-semibold hover:underline">{excerpt(r.text)}</Link>
                      <small className="text-xs text-muted">{fmt(m.caseNo, { n: r.number })}{r.kind === "complaint" ? ` · ${m.kindComplaint}: ${r.customer}` : sortByKey(r.kind) ? ` · ${sortByKey(r.kind)!.short[lang]}` : ""}</small>
                      {/* På mobilen ryms inte alla kolumner: platsen och den ansvariga står under texten. */}
                      <small className="block text-xs text-muted md:hidden">{r.placeName || m.noPlace} · {r.responsible ?? m.noResponsible}</small>
                    </td>
                    <td className="hidden px-2 py-3.5 md:table-cell md:px-3">{r.placeName || m.noPlace}</td>
                    <td className="hidden px-2 py-3.5 md:table-cell md:px-3">{r.responsible ?? m.noResponsible}</td>
                    <td className="px-2 py-3.5 whitespace-nowrap md:px-3">{formatDay(r.createdAt, now, lang)}</td>
                    <td className="px-2 py-3.5 md:px-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Chip tone={r.dismissed ? "neutral" : statusTone(r.status)}>{r.dismissed ? m.dismissed : extended && r.status === "VERIFY" ? m.statusFollowUp : statusLabel(r.status, m)}</Chip>
                        {/* Nivån Utökad: klassningen, och om dagen har gått. */}
                        {r.eventType && <Chip tone={severityTone(r.severity)}>{eventTypeLabel(r.eventType, m)} · {severityLabel(r.severity, m)}</Chip>}
                        {extended && !r.eventType && r.status !== "DONE" && <Chip tone="warn">{m.notClassified}</Chip>}
                        {isLate(r, today) && <Chip tone="danger">{m.late}</Chip>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
