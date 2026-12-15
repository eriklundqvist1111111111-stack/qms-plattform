import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { todayIso } from "@/core/dates";
import { formatStamp } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/deliveries/messages";
import { LIST_DAYS, outcomeLabel, readingsLine } from "@/modules/deliveries/rules";
import { listSince, loadDeliveries } from "@/modules/deliveries/store";
import { requireModule } from "@/modules/guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].printTitle };
}

/**
 * Leveranserna som ett dokument att skriva ut, till exempel till en inspektör: de senaste trettio dagarna,
 * de äldsta först. Alla leveranser för en längre period finns i revisionsmappen.
 */
export default async function DeliveriesPrintPage() {
  const user = await requireModule("deliveries");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const list = (await withUnit(user.unitId, () => loadDeliveries(listSince(now)))).reverse();

  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.title} title={m.printTitle}>
          <Link href="/deliveries" className="btn-on-fade">{m.back}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <article aria-label={m.printTitle} className="card flex flex-col gap-4 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-1 border-b border-line pb-3">
          <h2 className="h2">{m.printTitle}</h2>
          <p>{fmt(m.printLead, { company: user.companyName, unit: user.unitName, days: LIST_DAYS, day: todayIso(now) })}</p>
        </header>
        {list.length === 0 ? (
          <p className="text-muted">{m.printNone}</p>
        ) : (
          <table className="w-full border-collapse text-sm leading-5">
            <thead>
              <tr className="text-left text-muted">
                <th className="py-1.5 pr-3 font-semibold">{m.colWhen}</th>
                <th className="py-1.5 pr-3 font-semibold">{m.colSupplier}</th>
                <th className="py-1.5 pr-3 font-semibold">{m.colChecked}</th>
                <th className="py-1.5 pr-3 font-semibold">{m.colStatus}</th>
                <th className="py-1.5 font-semibold">{m.colBy}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((d) => (
                <tr key={d.id} className="break-inside-avoid border-t border-line align-top">
                  <td className="py-1.5 pr-3 whitespace-nowrap">{formatStamp(d.receivedAt)}</td>
                  <td className="py-1.5 pr-3 break-words">
                    <span className="font-semibold">{d.supplierName}</span>
                    {d.what && <span className="block">{d.what}</span>}
                  </td>
                  <td className="py-1.5 pr-3 break-words">
                    {d.readings.length > 0 && <span className="block">{readingsLine(d.readings, lang)}</span>}
                    {d.checks.map((c) => <span key={c.key} className="block">{c.text} {c.ok ? m.yes : m.no}</span>)}
                    <span className="block">{outcomeLabel(d.outcome, m)}</span>
                    {d.note && <span className="block">{d.note}</span>}
                  </td>
                  <td className="py-1.5 pr-3">{d.ok ? m.stOk : [m.stBad, d.issue?.label].filter(Boolean).join(": ")}</td>
                  <td className="py-1.5">{d.by}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </article>
    </>
  );
}
