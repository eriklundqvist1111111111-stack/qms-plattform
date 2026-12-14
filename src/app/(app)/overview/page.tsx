import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { requireUser } from "@/core/auth";
import { dayKey, formatDay, formatToday } from "@/core/format";
import { getT } from "@/core/i18n/server";
import { loadOverview } from "@/core/overview-store";
import { withUnit } from "@/core/scope";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.overview.title };
}

/** Översikten: högst tre saker att göra först, och det som ska vara klart snart. */
export default async function OverviewPage() {
  const user = await requireUser();
  const { m, lang } = await getT();
  const o = m.overview;
  const now = new Date();
  const { todo, soon } = await withUnit(user.unitId, () => loadOverview(o, lang, now));
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="caption">{formatToday(now, lang)}</p>
        <h1 className="h1">{o.title}</h1>
      </div>

      <section aria-labelledby="todo" className="card flex flex-col gap-4 p-6">
        <h2 id="todo" className="h2">{o.todoTitle}</h2>
        {todo.length === 0 ? (
          <div className="flex flex-col gap-1">
            <p className="font-semibold">{o.emptyTitle}</p>
            <p className="text-sm leading-5 text-muted">{o.emptyText}</p>
          </div>
        ) : (
          <ol className="flex flex-col gap-2">
            {todo.map((t) => (
              <li key={t.key}>
                <Link href={t.href} className="flex min-h-14 items-center gap-3 rounded-[10px] bg-sunken px-4 py-3 hover:bg-neutral-bg">
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-semibold">{t.title}</span>
                    {t.text && <span className="text-sm leading-5 text-muted">{t.text}</span>}
                  </span>
                  {t.urgent && <Chip tone="danger">{o.urgent}</Chip>}
                  <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      {soon.length > 0 && (
        <section aria-labelledby="soon" className="card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-0.5">
            <h2 id="soon" className="h2">{o.soonTitle}</h2>
            <p className="text-sm leading-5 text-muted">{o.soonText}</p>
          </div>
          <ul className="flex flex-col divide-y divide-line">
            {soon.map((a) => (
              <li key={a.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 py-2.5">
                <time dateTime={dayKey(a.dueDate!)} className="id w-24 shrink-0 whitespace-nowrap text-muted">{formatDay(a.dueDate!, now, lang)}</time>
                <span className="min-w-0 flex-1 basis-48 font-medium">{a.title}</span>
                <span className="text-sm text-muted">{a.responsible?.name ?? o.noResponsible}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link href="/plan" className="btn-secondary self-start">{o.openPlan}</Link>
    </div>
  );
}
