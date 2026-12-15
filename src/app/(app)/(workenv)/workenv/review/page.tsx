import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { messages } from "@/modules/workenv/messages";
import { dueStatus, readResults, summary } from "@/modules/workenv/rules";
import { loadWorkEnv, warnDaysFor, yearNumbers } from "@/modules/workenv/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].reviewTitle };
}

/** Den årliga uppföljningen: när den gjordes, när den ska göras igen, och de som är gjorda. */
export default async function ReviewPage() {
  const user = await requireModule("workenv");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const { data, warnDays, numbers } = await withUnit(user.unitId, async () => ({ data: await loadWorkEnv(), warnDays: await warnDaysFor(user.unitId), numbers: await yearNumbers(now) }));
  const last = data.reviews[0];
  const due = last ? dueStatus(todayIso(last.doneAt), todayIso(now), warnDays) : null;
  const text = last && due ? fmt(due.kind === "late" ? m.reviewLastLate : m.reviewLast, { day: formatDay(last.doneAt, now, lang), name: last.doneByName || m.someone, next: formatDay(fromIso(due.nextAt), now, lang) }) : m.reviewNever;
  return (
    <>
      <Hero eyebrow={m.title} title={m.reviewTitle} summary={text}>
        <Link href="/workenv" className="btn-on-fade">{m.back}</Link>
        {isAdmin(user.role) && <Link href="/workenv/review/new" className="btn-light">{m.reviewStart}</Link>}
      </Hero>
      <section aria-labelledby="we-year-title" className="bg-soft-card flex flex-col gap-1.5 rounded-2xl p-6">
        <h2 id="we-year-title" className="h2 text-brand-deep">{m.yearInApp}</h2>
        <p>{fmt(m.yearNumbers, numbers)}</p>
      </section>
      <section aria-labelledby="we-history-title" className="card flex flex-col gap-2 p-6">
        <h2 id="we-history-title" className="h2">{m.reviewHistory}</h2>
        {data.reviews.length === 0 ? (
          <p className="text-muted">{m.reviewEmpty}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {data.reviews.map((r) => {
              const n = summary(readResults(r.results));
              return (
                <li key={r.id}>
                  <Link href={`/workenv/review/${r.id}`} className="-mx-3 flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-3 py-3 hover:bg-surface-2">
                    <span className="flex min-w-0 flex-1 basis-48 flex-col gap-0.5">
                      <b className="font-semibold">{formatDay(r.doneAt, now, lang)}</b>
                      <small className="text-[13px] leading-[18px] text-muted">{r.doneByName || m.someone} · {fmt(m.reviewRow, n)}</small>
                    </span>
                    <Chip tone={n.issue ? "warn" : "ok"}>{n.issue ? `${n.issue} ${m.issue.toLowerCase()}` : m.ok}</Chip>
                    <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
