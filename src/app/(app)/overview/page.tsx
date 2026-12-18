import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { requireUser } from "@/core/auth";
import { dayKey, dayParts, formatToday } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { loadOverview } from "@/core/overview-store";
import { canWrite } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { hooksFor } from "@/modules/hook-registry";
import { guideFor, guideWordsFor } from "@/packs/guide-for";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.overview.title };
}

/** Översikten: läget i rubrikfältet, högst tre saker att göra först, och det som ska vara klart snart. */
export default async function OverviewPage() {
  const user = await requireUser();
  const { m, lang } = await getT();
  const o = m.overview;
  const now = new Date();
  // Modulerna som är på lägger sina brådskande saker överst, och visar sin egen del under.
  // Bara modulerna som rollen ser, och var och en med rollen personen har där.
  const active = hooksFor(user);
  const fromModules = (await Promise.all(active.map((a) => a.hooks.todo?.({ user: a.user, lang, now }) ?? []))).flat();
  // Guiden står kvar bland det första tills alla frågor är besvarade. Det som brådskar går ändå före.
  const guide = (await guideFor(user)).state;
  const left = guide.total - guide.answered;
  const guideTodo = guide.next ? [{ key: "guide", title: guide.answered > 0 ? m.guide.todoContinue : m.guide.todoStart, text: left === 1 ? m.guide.todoTextOne : fmt(m.guide.todoText, { n: left }), href: `/guide/${guide.next}`, urgent: false }] : [];
  const first = [...guideTodo, ...fromModules];
  const sections = await Promise.all(active.map(async (a) => ({ key: a.key, node: await a.hooks.section?.({ user: a.user, lang, now }) })));
  const { todo, soon, summary, warnDays } = await withUnit(user.unitId, () => loadOverview(user.unitId, o, lang, now, first, guideWordsFor(user, lang)));
  return (
    <>
      <Hero eyebrow={formatToday(now, lang)} title={o.title} summary={summary}>
        <Link href="/plan" className="btn-on-fade">{o.openPlan}</Link>
        {canWrite(user.role) && <Link href="/plan?new=1#new" className="btn-light">{o.addAction}</Link>}
      </Hero>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="todo" className="card flex min-w-0 flex-[999_1_520px] flex-col gap-4 p-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="todo" className="h2">{o.todoTitle}</h2>
            <Link href="/plan" className="text-sm font-semibold text-brand-text underline hover:text-brand-deep">{o.showAll}</Link>
          </div>
          {todo.length === 0 ? (
            <div className="flex flex-col gap-1">
              <p className="font-semibold">{o.emptyTitle}</p>
              <p className="text-sm text-muted">{o.emptyText}</p>
            </div>
          ) : (
            <ol className="flex flex-col divide-y divide-line">
              {todo.map((t) => (
                <li key={t.key}>
                  <Link href={t.href} className="-mx-3 flex min-h-14 items-center gap-3 rounded-xl px-3 py-3.5 hover:bg-surface-2">
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <b className="font-semibold">{t.title}</b>
                      {t.text && <small className="text-sm text-muted">{t.text}</small>}
                    </span>
                    {t.urgent && <Chip tone="danger">{o.urgent}</Chip>}
                    <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="soon" className="bg-soft-card flex min-w-0 flex-[1_1_300px] flex-col gap-4 rounded-2xl p-6">
          <div className="flex flex-col gap-0.5">
            <h2 id="soon" className="h2 text-brand-deep">{o.soonTitle}</h2>
            <p className="text-sm text-muted">{fmt(o.soonText, { days: warnDays })}</p>
          </div>
          {soon.length === 0 ? (
            <p className="text-sm text-muted">{fmt(o.soonEmpty, { days: warnDays })}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {soon.map((a) => {
                const d = dayParts(a.dueDate!, lang);
                return (
                  <li key={a.id} className="flex items-center gap-3 rounded-2xl bg-card p-3">
                    <time dateTime={dayKey(a.dueDate!)} className="bg-fade flex w-[52px] shrink-0 flex-col rounded-xl py-1.5 text-center text-on-brand">
                      <small className="text-[11px] leading-[14px] font-semibold">{d.month}</small>
                      <b className="text-lg leading-[22px]">{d.day}</b>
                    </time>
                    <span className="flex min-w-0 flex-col">
                      <b className="text-[15px] leading-5 font-semibold">{a.title}</b>
                      <small className="text-[13px] leading-[18px] text-muted">{a.responsible?.name ?? o.noResponsible}</small>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {sections.map((s) => s.node && <div key={s.key}>{s.node}</div>)}
    </>
  );
}
