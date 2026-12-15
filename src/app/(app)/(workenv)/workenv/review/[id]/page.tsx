import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { prisma } from "@/core/db";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { messages } from "@/modules/workenv/messages";
import { readResults, summary } from "@/modules/workenv/rules";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].protocol };
}

/** En gjord uppföljning: varje punkt som den löd, svaret, och åtgärden en brist blev. Går att skriva ut. */
export default async function ReviewProtocolPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("workenv");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const { id } = await params;
  const review = await withUnit(user.unitId, () => prisma.annualReview.findFirst({ where: { id } }));
  if (!review) notFound();
  const results = readResults(review.results);
  const n = summary(results);
  const label = { ok: m.ok, issue: m.issue, na: m.na } as const;
  const tone = { ok: "ok", issue: "danger", na: "neutral" } as const;
  const done = fmt(m.protocolDone, { day: formatDay(review.doneAt, now, lang), name: review.doneByName || m.someone });
  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.title} title={m.protocol} summary={done}>
          <Link href="/workenv/review" className="btn-on-fade">{m.back}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <section aria-label={m.protocol} className="card flex flex-col gap-4 p-6 print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-muted">{user.companyName}{user.unitName === user.companyName ? "" : ` · ${user.unitName}`}</p>
          <h2 className="h2">{m.yearReview}</h2>
          <p>{done}</p>
          <p className="font-semibold">{fmt(m.reviewRow, n)}</p>
          {review.note && <p>{review.note}</p>}
        </div>
        <table className="w-full border-collapse text-sm leading-5">
          <thead>
            <tr className="bg-fade-soft text-left text-brand-deep print:bg-transparent">
              <th className="rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.colPoint}</th>
              <th className="rounded-r-xl px-2 py-2.5 font-semibold md:px-3">{m.colAnswer}</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r, i) => (
              <tr key={r.key} className="border-t border-line align-top first:border-t-0">
                <td className="px-2 py-3 md:px-3">
                  <span className="block break-words">{i + 1}. {r.text}</span>
                  {r.note && <span className="block text-muted">{r.note}</span>}
                  {r.action && <Link href={`/plan#a-${r.action.id}`} className="block font-semibold text-brand-text underline print:text-ink print:no-underline">{fmt(m.becameAction, { title: r.action.title })}</Link>}
                </td>
                <td className="px-2 py-3 md:px-3"><Chip tone={tone[r.result]}>{label[r.result]}</Chip></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
