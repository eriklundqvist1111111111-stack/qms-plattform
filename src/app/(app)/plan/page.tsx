import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PrintButton } from "@/components/app/print-button";
import { requireUser } from "@/core/auth";
import { prisma } from "@/core/db";
import { dayKey, formatDay, isOverdue } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { actionSource } from "@/core/modules";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { MODULES } from "@/modules/registry";
import { ActionForm, CompleteBox, DeleteButton, ReopenButton } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.plan.title };
}

const FILTERS = ["open", "mine", "late", "done"] as const;
type Filter = (typeof FILTERS)[number];

type Props = { searchParams: Promise<{ show?: string }> };

/** Handlingsplanen: allt som ska göras, från modulerna och det som läggs in för hand. */
export default async function ActionPlanPage({ searchParams }: Props) {
  const user = await requireUser();
  const { m, lang } = await getT();
  const p = m.plan;
  const w = { ...p, cancel: m.common.cancel, save: m.common.save, add: m.common.add, undo: m.common.undo, remove: m.common.remove, saveFailed: m.common.saveFailed };
  const show = (await searchParams).show;
  const filter: Filter = FILTERS.includes(show as Filter) ? (show as Filter) : "open";
  const now = new Date();
  const write = canWrite(user.role);
  const { actions, people } = await withUnit(user.unitId, async () => ({
    actions: await prisma.action.findMany({
      include: { responsible: { select: { name: true } }, doneBy: { select: { name: true } } },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "asc" }, { createdAt: "asc" }],
    }),
    people: await prisma.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  }));
  const open = actions.filter((a) => !a.doneAt);
  const lists: Record<Filter, typeof actions> = {
    open,
    mine: open.filter((a) => a.responsibleId === user.id),
    late: open.filter((a) => isOverdue(a.dueDate, now)),
    done: actions.filter((a) => a.doneAt).sort((a, b) => b.doneAt!.getTime() - a.doneAt!.getTime()),
  };
  const labels: Record<Filter, string> = { open: p.filterOpen, mine: p.filterMine, late: p.filterLate, done: p.filterDone };
  const shown = lists[filter];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="h1">{p.title}</h1>
          <p className="text-sm leading-5 text-muted">{p.lead}</p>
        </div>
        <PrintButton label={m.common.print} />
      </div>

      <nav aria-label={p.show} className="no-print flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const on = f === filter;
          return (
            <Link
              key={f}
              href={f === "open" ? "/plan" : `/plan?show=${f}`}
              aria-current={on ? "page" : undefined}
              className={`flex min-h-12 items-center rounded-full border px-4 text-sm font-semibold ${on ? "border-ink bg-ink text-surface" : "border-control bg-surface text-ink hover:bg-sunken"}`}
            >
              {labels[f]} ({lists[f].length})
            </Link>
          );
        })}
      </nav>

      {shown.length === 0 ? (
        <p className="py-6 text-center text-muted">{filter === "open" ? p.emptyOpen : p.empty}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {shown.map((a) => {
            const late = !a.doneAt && isOverdue(a.dueDate, now);
            const source = actionSource(MODULES, user, a.source, lang);
            return (
              <li key={a.id} id={`a-${a.id}`} className="card flex scroll-mt-24 flex-wrap items-start gap-3 p-4">
                {a.doneAt ? (
                  <span role="img" className="flex size-[26px] shrink-0 items-center justify-center rounded-md bg-ok-bg text-ok" aria-label={p.done}>
                    <Check size={16} strokeWidth={3} aria-hidden="true" />
                  </span>
                ) : write ? (
                  <CompleteBox id={a.id} label={fmt(p.markDoneFor, { title: a.title })} w={w} />
                ) : (
                  <span aria-hidden="true" className="size-[26px] shrink-0 rounded-md border-2 border-line bg-sunken" />
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <p className={`font-semibold ${a.doneAt ? "text-muted line-through" : ""}`}>{a.title}</p>
                  {a.why && !a.doneAt && <p className="text-sm leading-5 text-muted">{a.why}</p>}
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-[18px] text-muted">
                    {source?.href ? (
                      <Link href={source.href} className="rounded-md bg-neutral-bg px-2 py-0.5 font-semibold text-neutral underline">{source.label}</Link>
                    ) : (
                      <span className="rounded-md bg-neutral-bg px-2 py-0.5 font-semibold text-neutral">{source?.label ?? p.manual}</span>
                    )}
                    <span>{a.responsible?.name ?? p.noResponsible}</span>
                    {a.doneAt ? (
                      <span>{a.doneBy ? fmt(p.doneBy, { day: formatDay(a.doneAt, now, lang), name: a.doneBy.name }) : fmt(p.doneOn, { day: formatDay(a.doneAt, now, lang) })}</span>
                    ) : a.dueDate ? (
                      <time dateTime={dayKey(a.dueDate)} className={late ? "font-semibold text-danger" : ""}>
                        {fmt(late ? p.late : p.dueBy, { day: formatDay(a.dueDate, now, lang) })}
                      </time>
                    ) : null}
                  </p>
                  {a.doneAt && a.doneComment && <p className="text-sm leading-5">{a.doneComment}</p>}
                  {write && (
                    <div className="no-print -mb-2 flex flex-wrap items-center gap-x-4">
                      {a.doneAt ? (
                        <ReopenButton id={a.id} label={m.common.undo} />
                      ) : (
                        <details className="w-full">
                          <summary className="flex min-h-12 cursor-pointer items-center text-sm font-semibold text-brand-text">{m.common.change}</summary>
                          <ActionForm people={people} w={w} action={{ id: a.id, title: a.title, responsibleId: a.responsibleId, dueDate: a.dueDate ? dayKey(a.dueDate) : "" }} />
                          {a.source === "manual" && isAdmin(user.role) && <DeleteButton id={a.id} label={m.common.remove} confirmText={p.confirmRemove} />}
                        </details>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {write && (
        <details className="no-print card p-4">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {p.addTitle}</summary>
          <ActionForm people={people} w={w} />
        </details>
      )}
    </div>
  );
}
