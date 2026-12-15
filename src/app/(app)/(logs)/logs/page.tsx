import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Fold } from "@/components/app/fold";
import { Hero } from "@/components/app/hero";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { logsContent } from "@/modules/logs/content-for";
import { latestLine } from "@/modules/logs/form-points";
import { messages } from "@/modules/logs/messages";
import { everyLabel, formatValue, limitText, stateLabel, stateTone } from "@/modules/logs/rules";
import { loadPlaces, loadPoints, totals } from "@/modules/logs/store";
import { PointForm, type KindOption } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Loggarna: mätpunkterna med sitt senaste värde och läget. */
export default async function LogsPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const user = await requireModule("logs");
  const { lang } = await getT();
  const m = messages[lang];
  const all = (await searchParams).all === "1";
  const admin = isAdmin(user.role);
  const { points, places } = await withUnit(user.unitId, async () => ({ points: await loadPoints(), places: admin ? await loadPlaces() : [] }));
  const active = points.filter((p) => p.active);
  const shown = all ? points : active;
  const gone = points.length - active.length;
  const n = totals(points);
  const num = (v: number | undefined) => (v === undefined ? "" : formatValue(v, lang));
  const kinds: KindOption[] = logsContent(user.pack).kinds.map((k) => ({ key: k.key, name: k.name[lang], measure: k.measure, min: num(k.min), max: num(k.max), every: k.every ?? "", strict: k.strict === true }));

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={n.points === 0 ? m.summaryEmpty : fmt(m.summary, n)}>
        {active.length > 0 && <Link href="/logs/print" className="btn-on-fade">{m.printOpen}</Link>}
        {canWrite(user.role) && active.length > 0 && <Link href="/logs/log" className="btn-light">{m.logAll}</Link>}
      </Hero>
      <p className="text-muted">{m.lead}</p>

      {admin && (
        <section className="card p-6">
          <Fold summary={`+ ${m.newPoint}`} startOpen={points.length === 0}>
            <PointForm m={m} kinds={kinds} places={places} />
          </Fold>
        </section>
      )}

      <section aria-labelledby="logs-list-title" className="card flex flex-col gap-3 p-6">
        <h2 id="logs-list-title" className="h2">{m.listTitle}</h2>
        {shown.length === 0 ? (
          <p className="text-muted">{admin ? m.empty : m.emptyReader}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {shown.map((p) => (
              <li key={p.id} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Link href={`/logs/${p.id}`} className="flex min-h-12 items-center font-semibold text-brand-text underline">{p.name}</Link>
                  {p.active ? <Chip tone={stateTone(p.state)}>{stateLabel(p.state, m)}</Chip> : <Chip tone="neutral">{m.inactive}</Chip>}
                  {p.place && <span className="text-sm text-muted">{p.place.name}</span>}
                </div>
                <p className="text-sm">{latestLine(p, m, lang)}</p>
                <p className="text-sm text-muted">{fmt(m.pointLine, { limit: limitText(p, p.measure, m, lang), every: everyLabel(p.every, m) })}</p>
              </li>
            ))}
          </ul>
        )}
        {gone > 0 && <Link href={all ? "/logs" : "/logs?all=1"} className="flex min-h-12 items-center self-start text-sm font-semibold text-brand-text underline">{all ? m.hideInactive : m.showInactive}</Link>}
      </section>
    </>
  );
}
