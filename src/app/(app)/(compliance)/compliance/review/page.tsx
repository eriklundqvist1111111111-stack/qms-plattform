import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { messages } from "@/modules/compliance/messages";
import { canSeeReview, reviewDue } from "@/modules/compliance/review";
import { warnDaysFor } from "@/modules/compliance/store";
import { requireModule } from "@/modules/guard";
import { agendaFor } from "./load";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].review };
}

/**
 * Ledningens genomgång: när den gjordes och ska göras igen, besluten från förra gången med läget i
 * handlingsplanen, dagordningen och protokollen. Den ansvariga och läsaren ser sidan.
 */
export default async function ReviewPage() {
  const user = await requireModule("compliance");
  if (!canSeeReview(user.role)) redirect("/compliance");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const [{ agenda, reviews, previous }, warnDays] = await Promise.all([agendaFor(user, lang), warnDaysFor(user.unitId)]);
  const last = reviews[0];
  const due = last ? reviewDue(last.heldAt, todayIso(now), warnDays) : null;
  const day = (iso: string) => formatDay(fromIso(iso), now, lang);
  const text = last && due ? fmt(due.kind === "late" ? m.reviewLastLate : m.reviewLast, { day: day(last.heldAt), next: day(due.nextAt) }) : m.reviewNever;
  const tone = { done: "ok", late: "danger", open: "brand" } as const;
  const label = { done: m.dsDone, late: m.dsLate, open: m.dsOpen } as const;

  return (
    <>
      <Hero eyebrow={m.title} title={m.review} summary={text}>
        <Link href="/compliance" className="btn-on-fade">{m.back}</Link>
        {isAdmin(user.role) && <Link href="/compliance/review/new" className="btn-light">{m.reviewStart}</Link>}
      </Hero>
      <p className="text-muted">{m.reviewLead}</p>

      {previous.length > 0 && (
        <section aria-labelledby="review-previous-title" className="card flex flex-col gap-2 p-6">
          <h2 id="review-previous-title" className="h2">{m.previous}</h2>
          <ul className="flex flex-col divide-y divide-line">
            {previous.map((d, i) => (
              <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <span className="min-w-0 flex-1 basis-48 break-words">
                  {d.actionId ? <Link href={`/plan#a-${d.actionId}`} className="font-semibold text-brand-text underline">{d.title}</Link> : d.title}
                </span>
                {d.state !== "text" && <Chip tone={tone[d.state]}>{label[d.state]}</Chip>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="review-history-title" className="card flex flex-col gap-2 p-6">
        <h2 id="review-history-title" className="h2">{m.reviewHistory}</h2>
        {reviews.length === 0 ? (
          <p className="text-muted">{m.reviewEmpty}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {reviews.map((r) => (
              <li key={r.id}>
                <Link href={`/compliance/review/${r.id}`} className="-mx-3 flex min-h-14 items-center gap-3 rounded-xl px-3 py-3 hover:bg-surface-2">
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <b className="font-semibold">{day(r.heldAt)}</b>
                    <small className="text-[13px] leading-[18px] text-muted">{fmt(m.reviewRow, { name: r.doneByName || m.someone, n: r.points.reduce((n, p) => n + p.decisions.length, 0) })}</small>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="review-agenda-title" className="card flex flex-col gap-3 p-6">
        <h2 id="review-agenda-title" className="h2">{m.agenda}</h2>
        <p className="text-sm text-muted">{m.agendaLead}</p>
        <ol className="flex list-decimal flex-col gap-2 pl-6">
          {agenda.map(({ point }) => (
            <li key={point.key}>
              <b className="font-semibold">{point.title[lang]}</b>
              <span className="block text-sm text-muted">{point.help[lang]}</span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
