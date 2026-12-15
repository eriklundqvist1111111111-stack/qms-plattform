import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/compliance/messages";
import { canSeeReview } from "@/modules/compliance/review";
import { loadReview } from "@/modules/compliance/store";
import { requireModule } from "@/modules/guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].protocol };
}

/**
 * Protokollet från en genomgång, som det blev: varje punkt med siffrorna från appen den dagen, anteckningen
 * och besluten. Går att skriva ut. Den ansvariga och läsaren ser det.
 */
export default async function ProtocolPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("compliance");
  if (!canSeeReview(user.role)) redirect("/compliance");
  const { lang } = await getT();
  const m = messages[lang];
  const { id } = await params;
  const review = await withUnit(user.unitId, () => loadReview(id));
  if (!review) notFound();
  const title = fmt(m.protocolTitle, { day: review.heldAt });
  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.review} title={m.protocol} summary={title}>
          <Link href="/compliance/review" className="btn-on-fade">{m.backReview}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <article aria-label={m.protocol} className="card flex flex-col gap-5 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-muted">{user.companyName}{user.unitName === user.companyName ? "" : ` · ${user.unitName}`}</p>
          <h2 className="h2">{title}</h2>
          <p>{fmt(m.protocolAttendees, { names: review.attendees })}</p>
          <p className="text-sm text-muted">{fmt(m.protocolBy, { name: review.doneByName || m.someone })}</p>
        </header>
        <ol className="flex flex-col divide-y divide-line">
          {review.points.map((p, i) => (
            <li key={p.key} className="flex flex-col gap-1.5 py-4 first:pt-0" data-testid="protocol-point">
              <h3 className="font-semibold">{i + 1}. {p.title}</h3>
              {p.figures.map((f, j) => <p key={j} className="text-sm text-muted">{f}</p>)}
              {p.note ? <p className="break-words whitespace-pre-line">{p.note}</p> : p.decisions.length === 0 && <p className="text-muted">{m.protocolNothing}</p>}
              {p.decisions.length > 0 && (
                <div>
                  <p className="font-semibold">{m.pointDecisions}</p>
                  <ul className="flex list-disc flex-col gap-1 pl-5">
                    {p.decisions.map((d, j) => (
                      <li key={j} className="break-words">
                        {d.title}
                        {d.actionId && <> <Link href={`/plan#a-${d.actionId}`} className="font-semibold text-brand-text underline print:hidden">{m.becameAction}</Link></>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ol>
        <section aria-labelledby="protocol-conclusion-title" className="flex flex-col gap-1">
          <h3 id="protocol-conclusion-title" className="font-semibold">{m.conclusion}</h3>
          <p className="break-words whitespace-pre-line">{review.conclusion}</p>
        </section>
      </article>
    </>
  );
}
