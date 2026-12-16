import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { unitsFor } from "@/core/accounts";
import { requireUser } from "@/core/auth";
import { todayIso } from "@/core/dates";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { needsHelp, sortUnits, totals } from "@/core/units-overview";
import { unitStatus } from "@/packs/unit-status";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.units.reportTitle };
}

/**
 * Samlad lägesrapport (docs/grunden.md): läget på personens enheter på en sida att skriva ut, t.ex. till en
 * styrelse eller ledningsgrupp. Bara antal och rubriker, aldrig vad som står i ett ärende.
 */
export default async function UnitsReportPage() {
  const user = await requireUser();
  const { m, lang } = await getT();
  const u = m.units;
  const now = new Date();
  const mine = user.readLinkUntil === null ? await unitsFor(user.accountId) : [];
  const units = sortUnits(await Promise.all(mine.map((row) => unitStatus(user, row, m, lang, now))));
  return (
    <>
      <Hero eyebrow={u.allTitle} title={u.reportTitle} summary={fmt(u.reportLead, { company: user.companyName, day: todayIso(now) })}>
        <Link href="/units" className="btn-on-fade">{u.backToUnits}</Link>
        <PrintButton label={u.print} />
      </Hero>
      <section aria-labelledby="report-title" className="card flex flex-col gap-4 p-6 print:border-0 print:p-0 print:shadow-none">
        <h2 id="report-title" className="h2">{user.companyName}</h2>
        <p className="font-semibold">{fmt(u.reportTotals, totals(units))}</p>
        <ul className="flex flex-col divide-y divide-line">
          {units.map((x) => (
            <li key={x.unitId} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
              <h3 className="font-semibold">{x.name}: {needsHelp(x) ? u.needsHelp.toLowerCase() : u.inOrder.toLowerCase()}</h3>
              <p className="text-sm">{fmt(u.numbers, { urgent: x.urgent, late: x.late, open: x.open })} {x.guide ? fmt(u.guideLine, x.guide) : ""}</p>
              {x.todo.length > 0 ? (
                <ul className="flex list-disc flex-col pl-6 text-sm">
                  {x.todo.map((t) => <li key={t.key}>{t.title}{t.urgent ? ` (${m.overview.urgent.toLowerCase()})` : ""}</li>)}
                </ul>
              ) : (
                <p className="text-sm text-muted">{u.nothing}</p>
              )}
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">{u.reportOnlyYours}</p>
      </section>
    </>
  );
}
