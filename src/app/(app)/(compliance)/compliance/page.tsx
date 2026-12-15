import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Fold } from "@/components/app/fold";
import { Hero } from "@/components/app/hero";
import { fromIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/compliance/messages";
import { canSeeReview, reviewDue } from "@/modules/compliance/review";
import { summarize } from "@/modules/compliance/rules";
import { lastReviewDay, warnDaysFor } from "@/modules/compliance/store";
import { requireModule } from "@/modules/guard";
import { listsFor } from "./load";
import { ListsForm } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Kravlistorna: en per lag eller standard, med hur många krav som är i ordning. */
export default async function CompliancePage() {
  const user = await requireModule("compliance");
  const { lang } = await getT();
  const m = messages[lang];
  const { all: every, lists } = await listsFor(user, lang);
  const on = new Set(lists.map((l) => l.list.key));
  const all = summarize(lists.flatMap((l) => l.rows.map((r) => r.status)));
  // Ledningens genomgång: när den gjordes och ska göras igen. Alla ser det, men protokollet läses av den ansvariga och läsaren.
  const now = new Date();
  const [held, warnDays] = await Promise.all([withUnit(user.unitId, () => lastReviewDay()), warnDaysFor(user.unitId)]);
  const due = held ? reviewDue(held, todayIso(now), warnDays) : null;
  const day = (iso: string) => formatDay(fromIso(iso), now, lang);

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={lists.length ? fmt(m.summary, all) : m.noLists}>
        {/* Läslänken hör till grunden (Inställningar): en revisor kan få läsa utan eget konto. */}
        {isAdmin(user.role) && <Link href="/settings/links" className="btn-on-fade">{m.readLink}</Link>}
        {isAdmin(user.role) && <Link href="/compliance/folder" className="btn-light">{m.folder}</Link>}
      </Hero>
      <p className="text-muted">{m.lead}</p>
      <section aria-labelledby="compliance-lists-title" className="flex flex-col gap-4">
        <h2 id="compliance-lists-title" className="sr-only">{m.lists}</h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {lists.map(({ list, summary: s }) => (
            <li key={list.key} className="card flex min-w-0 flex-col gap-3 p-6">
              <h3 className="h2">{list.name[lang]}</h3>
              <p className="text-sm text-muted">{list.short[lang]}</p>
              <p className="font-semibold">{fmt(m.listSummary, { ok: s.ok, total: s.total })}</p>
              <p className="flex flex-wrap gap-2">
                {s.missing > 0 && <Chip tone="danger">{fmt(m.countMissing, { n: s.missing })}</Chip>}
                {s.review > 0 && <Chip tone="warn">{fmt(m.countReview, { n: s.review })}</Chip>}
                {s.none > 0 && <Chip tone="neutral">{fmt(m.countNone, { n: s.none })}</Chip>}
                {s.missing + s.review + s.none === 0 && <Chip tone="ok">{m.allOk}</Chip>}
              </p>
              <div className="mt-auto pt-1"><Link href={`/compliance/${list.key}`} className="btn-secondary">{m.openList}</Link></div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="compliance-review-title" className="card flex flex-col gap-2 p-6">
        <h2 id="compliance-review-title" className="h2">{m.review}</h2>
        <p>{held && due ? fmt(due.kind === "late" ? m.reviewLastLate : m.reviewLast, { day: day(held), next: day(due.nextAt) }) : m.reviewNever}</p>
        <p className="text-sm text-muted">{m.reviewLead}</p>
        {canSeeReview(user.role) ? <div className="pt-1"><Link href="/compliance/review" className="btn-secondary">{m.reviewOpen}</Link></div> : <p className="text-sm text-muted">{m.reviewOnlyAdmin}</p>}
      </section>

      {isAdmin(user.role) && every.length > 1 && (
        <section className="card p-6">
          <Fold summary={m.choose} startOpen={lists.length === 0}>
            <ListsForm m={m} lists={every.map((l) => ({ key: l.key, name: l.name[lang], short: l.short[lang], on: on.has(l.key) }))} />
          </Fold>
        </section>
      )}
    </>
  );
}
