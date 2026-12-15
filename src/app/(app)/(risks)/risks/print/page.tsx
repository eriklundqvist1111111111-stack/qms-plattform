import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { riskAreas } from "@/modules/risks/areas";
import { messages } from "@/modules/risks/messages";
import { answerLabel, levelLabel, levelOf, riskScore, riskSourceKey, type Answer } from "@/modules/risks/rules";
import { loadRisks } from "@/modules/risks/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].printTitle };
}

type Row = { id: string; answer: Answer; probability: number | null; consequence: number | null; note: string };

/**
 * Riskbedömningen som ett dokument att skriva ut eller spara som PDF: varje fråga och egen risk med svar,
 * nivå, vad risken består i och åtgärden. Det är den skriftliga riskbedömningen som föreskrifterna kräver.
 */
export default async function RiskPrintPage() {
  const user = await requireModule("risks");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const areas = riskAreas(user.pack);
  const data = await withUnit(user.unitId, () => loadRisks(areas));
  const last = data.reviews[0];

  /** En rad i tabellen: frågan eller risken, svaret, nivån med uträkningen, anteckningen och åtgärden. */
  const line = (key: string, text: string, row: Row | undefined) => {
    const level = row ? levelOf(row) : null;
    const a = row ? data.actionBySource.get(riskSourceKey(row.id)) : undefined;
    const action = !a ? m.noAction : a.doneAt ? fmt(m.actionDone, { title: a.title, day: formatDay(a.doneAt, now, lang) }) : fmt(m.actionOpen, { title: a.title, name: a.responsible ?? m.noResponsible, day: a.dueDate ? formatDay(a.dueDate, now, lang) : "–" });
    return (
      <tr key={key} className="border-t border-line align-top break-inside-avoid">
        <td className="px-2 py-2.5 md:px-3">{text}</td>
        <td className="px-2 py-2.5 whitespace-nowrap md:px-3">{row ? answerLabel(row.answer, m) : m.notAnswered}</td>
        <td className="px-2 py-2.5 md:px-3">{row && level ? fmt(m.scoreLine, { level: levelLabel(level, m), p: row.probability!, c: row.consequence!, score: riskScore(row.probability, row.consequence)! }) : m.noAction}</td>
        <td className="px-2 py-2.5 md:px-3">{row?.note || m.noAction}</td>
        <td className="px-2 py-2.5 md:px-3">{row && level ? action : m.noAction}</td>
      </tr>
    );
  };
  const head = (
    <thead>
      <tr className="bg-fade-soft text-left text-brand-deep print:bg-transparent">
        <th className="w-[34%] rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.colQuestion}</th>
        <th className="px-2 py-2.5 font-semibold md:px-3">{m.colAnswer}</th>
        <th className="px-2 py-2.5 font-semibold md:px-3">{m.colLevel}</th>
        <th className="px-2 py-2.5 font-semibold md:px-3">{m.colNote}</th>
        <th className="rounded-r-xl px-2 py-2.5 font-semibold md:px-3">{m.colAction}</th>
      </tr>
    </thead>
  );
  const n = data.levels;

  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.eyebrow} title={m.printTitle}>
          <Link href="/risks" className="btn-on-fade">{m.back}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <section aria-label={m.printTitle} className="card flex flex-col gap-5 p-6 print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-col gap-1">
          <h2 className="h2">{m.printTitle}</h2>
          <p>{fmt(m.printLead, { company: user.companyName, unit: user.unitName, day: todayIso(now) })}</p>
          <p className="font-semibold">{fmt(m.risksLine, { high: n.HIGH, medium: n.MEDIUM, low: n.LOW })}</p>
          <p>{last ? fmt(m.reviewLast, { day: formatDay(last.doneAt, now, lang), name: last.doneByName || m.someone }) : m.reviewNever}</p>
          <p className="text-sm text-muted">{m.printLegend}</p>
        </div>
        {areas.map((a) => (
          <div key={a.slug} className="flex flex-col gap-2">
            <h3 className="font-semibold">{a.name[lang]}</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm leading-5 print:min-w-0">
                {head}
                <tbody>{a.questions.map((q) => line(q.key, q.text[lang], data.byKey.get(q.key)))}</tbody>
              </table>
            </div>
          </div>
        ))}
        {data.own.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold">{m.ownTitle}</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm leading-5 print:min-w-0">
                {head}
                <tbody>{data.own.map((r) => line(r.id, r.title ?? "", r))}</tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
