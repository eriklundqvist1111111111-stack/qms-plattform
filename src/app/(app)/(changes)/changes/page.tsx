import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { toIso } from "@/core/dates";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/changes/messages";
import { changeNo, stageLabel, stageTone } from "@/modules/changes/rules";
import { counts, loadChanges } from "@/modules/changes/store";
import { requireModule } from "@/modules/guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Ändringarna: det som pågår, och med ett val även det som avslogs. */
export default async function ChangesPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const user = await requireModule("changes");
  const m = messages[user.lang];
  const all = (await searchParams).all === "1";
  const { rows, n } = await withUnit(user.unitId, async () => ({ rows: await loadChanges(all), n: await counts() }));
  const open = n.proposed + n.assessed + n.doing + n.followup;
  const hidden = n.rejected + n.closed;
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={open + hidden ? fmt(m.summary, { n: open, proposed: n.proposed, assessed: n.assessed }) : m.summaryEmpty}>
        {canWrite(user.role) && <Link href="/changes/new" className="btn-light">{m.newChange}</Link>}
      </Hero>

      <p className="max-w-[75ch] text-muted">{m.lead}</p>

      <section aria-labelledby="changes-list-title" className="card flex flex-col gap-4 p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="changes-list-title" className="h2">{m.title}</h2>
          {hidden > 0 && <Link href={all ? "/changes" : "/changes?all=1"} className="no-print text-sm font-semibold text-brand-text underline">{all ? m.showOpen : m.showClosed}</Link>}
        </div>
        {rows.length === 0 ? (
          <p className="py-4 text-center text-muted">{open + hidden ? m.emptyOpen : m.empty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm leading-5 md:min-w-[600px]">
              <thead>
                <tr className="bg-fade-soft text-left text-brand-deep">
                  <th className="rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.colChange}</th>
                  <th className="hidden px-2 py-2.5 font-semibold md:table-cell md:px-3">{m.colPlanned}</th>
                  <th className="hidden px-2 py-2.5 font-semibold md:table-cell md:px-3">{m.colResponsible}</th>
                  <th className="rounded-r-xl px-2 py-2.5 font-semibold md:px-3">{m.colStage}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-line first:border-t-0">
                    <td className="px-2 py-3.5 md:px-3">
                      <Link href={`/changes/${r.id}`} className="block font-semibold hover:underline">{r.title}</Link>
                      <small className="text-xs text-muted">{changeNo(r.number)}{r.stage === "followup" && r.followUpAt && ` · ${fmt(m.colFollowUp, { day: toIso(r.followUpAt) })}`}</small>
                      {/* På mobilen ryms inte alla kolumner: datum och vem som håller i den står under titeln. */}
                      <small className="block text-xs text-muted md:hidden">{r.plannedAt ? toIso(r.plannedAt) : m.noDate} · {r.responsible?.name ?? m.noResponsible}</small>
                    </td>
                    <td className="id hidden px-2 py-3.5 whitespace-nowrap md:table-cell md:px-3">{r.plannedAt ? toIso(r.plannedAt) : "–"}</td>
                    <td className="hidden px-2 py-3.5 md:table-cell md:px-3">{r.responsible?.name ?? m.noResponsible}</td>
                    <td className="px-2 py-3.5 md:px-3"><Chip tone={stageTone(r.stage)}>{stageLabel(r.stage, m)}</Chip></td>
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
