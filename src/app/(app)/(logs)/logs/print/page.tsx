import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { todayIso } from "@/core/dates";
import { formatStamp } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { messages } from "@/modules/logs/messages";
import { everyLabel, limitText, PRINT_DAYS, valueText } from "@/modules/logs/rules";
import { loadPoints, readingsSince } from "@/modules/logs/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].printTitle };
}

/**
 * Loggen som ett dokument att skriva ut, till exempel till en inspektör: varje mätpunkt som används, med
 * gränsen och alla värden de senaste trettio dagarna. Hela loggen för en längre period finns i revisionsmappen.
 */
export default async function LogPrintPage() {
  const user = await requireModule("logs");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const { points, readings } = await withUnit(user.unitId, async () => ({ points: await loadPoints(now, { active: true }), readings: await readingsSince(new Date(now.getTime() - PRINT_DAYS * 86_400_000)) }));

  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.title} title={m.printTitle}>
          <Link href="/logs" className="btn-on-fade">{m.backLogs}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <article aria-label={m.printTitle} className="card flex flex-col gap-6 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-1 border-b border-line pb-3">
          <h2 className="h2">{m.printTitle}</h2>
          <p>{fmt(m.printLead, { company: user.companyName, unit: user.unitName, days: PRINT_DAYS, day: todayIso(now) })}</p>
        </header>
        {points.length === 0 && <p className="text-muted">{m.emptyReader}</p>}
        {points.map((p) => {
          const rows = readings.get(p.id) ?? [];
          return (
            <section key={p.id} aria-labelledby={`print-${p.id}`} className="flex flex-col gap-2">
              <div className="break-after-avoid">
                <h3 id={`print-${p.id}`} className="font-semibold">{p.name}</h3>
                <p className="text-sm text-muted">{[p.place?.name, limitText(p, p.measure, m, lang), everyLabel(p.every, m)].filter(Boolean).join(" · ")}</p>
              </div>
              {rows.length === 0 ? (
                <p className="text-sm text-muted">{m.printNone}</p>
              ) : (
                <table className="w-full border-collapse text-sm leading-5">
                  <thead>
                    <tr className="text-left text-muted">
                      <th className="py-1.5 pr-3 font-semibold">{m.colWhen}</th>
                      <th className="py-1.5 pr-3 font-semibold">{m.colValue}</th>
                      <th className="py-1.5 pr-3 font-semibold">{m.colStatus}</th>
                      <th className="py-1.5 pr-3 font-semibold">{m.colHandled}</th>
                      <th className="py-1.5 font-semibold">{m.colBy}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="break-inside-avoid border-t border-line align-top">
                        <td className="py-1.5 pr-3 whitespace-nowrap">{formatStamp(r.measuredAt)}</td>
                        <td className="py-1.5 pr-3 font-semibold whitespace-nowrap">{valueText(r.value, r.measure, lang)}</td>
                        <td className="py-1.5 pr-3 whitespace-nowrap">{r.ok ? m.inside : m.outside}</td>
                        <td className="py-1.5 pr-3 break-words">{[r.handled, r.note].filter(Boolean).join(". ")}</td>
                        <td className="py-1.5">{r.doneBy?.name ?? r.doneByName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          );
        })}
      </article>
    </>
  );
}
