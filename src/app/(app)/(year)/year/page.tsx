import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireUser } from "@/core/auth";
import { requireModule } from "@/modules/guard";
import { hooksFor } from "@/modules/hook-registry";
import { messages } from "@/modules/year/messages";
import { activityStatus, intervalLabel } from "@/modules/year/rules";
import { activityRows, counts, warnDaysFor } from "@/modules/year/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

const STATUSES = ["all", "late", "soon", "planned"] as const;
type StatusFilter = (typeof STATUSES)[number];

/** Året: allt som återkommer, det som ska göras först överst. */
export default async function YearPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requireModule("year");
  const { lang } = await getT();
  const m = messages[lang];
  const sp = await searchParams;
  const status: StatusFilter = STATUSES.includes(sp.status as StatusFilter) ? (sp.status as StatusFilter) : "all";
  const now = new Date();
  const { all, warnDays } = await withUnit(user.unitId, async () => {
    const warnDays = await warnDaysFor(user.unitId);
    return { warnDays, all: await activityRows(warnDays, m) };
  });
  const rows = status === "all" ? all : all.filter((r) => r.status.kind === status);
  // Det andra påslagna moduler har med datum (t.ex. kontrollerna) visas under, för att året ska gå att se på ett ställe.
  const today = todayIso(now);
  // De andra modulerna frågas med personens egentliga roll: rollen i Året säger inget om vad hen ser i dem.
  const session = await requireUser();
  const others = (await Promise.all(hooksFor(session).filter((a) => a.key !== "year").map(async (a) => ({ key: a.key, group: await a.hooks.scheduled?.({ user: a.user, lang, now }) })))).flatMap((o) => (o.group ? [{ key: o.key, ...o.group }] : []));
  const n = counts(all);
  const labels: Record<StatusFilter, string> = { all: m.filterAll, late: m.filterLate, soon: m.filterSoon, planned: m.filterPlanned };

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={n.all ? fmt(m.summary, { n: n.all, late: n.late, soon: n.soon, days: warnDays }) : m.summaryEmpty}>
        {canWrite(user.role) && <Link href="/year/new" className="btn-light">{m.newActivity}</Link>}
      </Hero>

      <nav aria-label={m.show} className="no-print flex flex-wrap items-center gap-2">
        {STATUSES.map((f) => {
          const on = f === status;
          return (
            <Link
              key={f}
              href={f === "all" ? "/year" : `/year?status=${f}`}
              aria-current={on ? "page" : undefined}
              className={`flex min-h-12 items-center rounded-full border px-4 text-sm font-semibold ${on ? "bg-fade shadow-brand on-fade border-transparent text-on-brand" : "border-control bg-card text-ink hover:bg-surface-2"}`}
            >
              {labels[f]} ({n[f]})
            </Link>
          );
        })}
        {n.all > 0 && <a href="/year/export" className="btn-text ml-auto text-sm">{m.exportLink}</a>}
      </nav>

      <section className="card p-6">
        {rows.length === 0 ? (
          <p className="py-4 text-center text-muted">{n.all ? m.empty : m.emptyStart}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm leading-5 md:min-w-[640px]">
              <thead>
                <tr className="bg-fade-soft text-left text-brand-deep">
                  <th className="rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.colActivity}</th>
                  <th className="hidden px-2 py-2.5 font-semibold md:table-cell md:px-3">{m.interval}</th>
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
                      {/* På mobilen ryms inte alla kolumner: intervallet och den ansvariga står under namnet. */}
                      <small className="block text-xs text-muted md:hidden">{intervalLabel(r.intervalMonths, m)} · {r.owner ?? m.noOwner}</small>
                    </td>
                    <td className="hidden px-2 py-3.5 md:table-cell md:px-3">{intervalLabel(r.intervalMonths, m)}</td>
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

      {others.map((o) => (
        <section key={o.key} aria-labelledby={`year-${o.key}`} className="card flex flex-col gap-4 p-6">
          <h2 id={`year-${o.key}`} className="h2">{o.title}</h2>
          <ul className="flex flex-col divide-y divide-line">
            {o.items.map((it) => {
              const st = activityStatus(it.nextAt, today, warnDays, m);
              return (
                <li key={it.key} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
                    <Link href={it.href} className="font-semibold break-words hover:underline">{it.name}</Link>
                    <span className="text-sm text-muted">{it.detail} · {it.owner ?? m.noOwner}</span>
                  </div>
                  <span className="text-sm whitespace-nowrap">{formatDay(fromIso(it.nextAt), now, lang)}</span>
                  <Chip tone={st.tone}>{st.label}</Chip>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
