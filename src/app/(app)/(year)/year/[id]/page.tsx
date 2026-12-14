import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { messages } from "@/modules/year/messages";
import { activityStatus, intervalLabel } from "@/modules/year/rules";
import { warnDaysFor } from "@/modules/year/store";
import { DeleteForm, DoneForm, EditActivityForm } from "../forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** En aktivitet: uppgifterna, när den ska göras nästa gång, markera som gjord, och historiken. */
export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("year");
  const { m: core } = await getT();
  const m = messages[user.lang];
  const { id } = await params;
  const today = todayIso();
  const data = await withUnit(user.unitId, async () => {
    const activity = await prisma.activity.findFirst({
      where: { id },
      include: { owner: { select: { name: true } }, completions: { orderBy: [{ doneAt: "desc" }, { createdAt: "desc" }], include: { user: { select: { name: true } } } } },
    });
    if (!activity) return null;
    return {
      activity,
      warnDays: await warnDaysFor(user.unitId),
      people: await prisma.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    };
  });
  if (!data) notFound();
  const { activity, warnDays, people } = data;
  const nextAt = toIso(activity.nextAt);
  const status = activityStatus(nextAt, today, warnDays, m);
  const last = activity.completions[0];
  const write = canWrite(user.role);
  const facts: [string, string][] = [
    [m.interval, intervalLabel(activity.intervalMonths, m)],
    [m.owner, activity.owner?.name ?? m.noOwner],
    [m.note, activity.note || "–"],
  ];

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={activity.name} summary={`${intervalLabel(activity.intervalMonths, m)} · ${m.nextAt} ${nextAt}`}>
        <Link href="/year" className="btn-on-fade">{m.back}</Link>
      </Hero>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="act-details-title" className="card flex min-w-0 flex-[999_1_420px] flex-col gap-4 p-6">
          <h2 id="act-details-title" className="h2">{m.details}</h2>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
            {facts.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="min-w-0 font-medium break-words whitespace-pre-line">{value}</dd>
              </div>
            ))}
          </dl>
          {write && (
            <details className="no-print rounded-2xl bg-surface-2 px-4">
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.edit}</summary>
              <div className="pb-4">
                <EditActivityForm
                  m={m} save={core.common.save} saved={core.settings.saved} id={activity.id} people={people} today={today}
                  activity={{ name: activity.name, intervalMonths: activity.intervalMonths, nextAt, ownerId: activity.ownerId, note: activity.note }}
                />
              </div>
            </details>
          )}
        </section>

        <section aria-labelledby="act-next-title" className="bg-soft-card flex min-w-0 flex-[1_1_280px] flex-col gap-3 rounded-2xl p-6">
          <h2 id="act-next-title" className="h2 text-brand-deep">{m.nextTitle}</h2>
          <p className="id text-[32px] leading-[40px] font-bold text-brand-deep">{nextAt}</p>
          <div><Chip tone={status.tone}>{status.label}</Chip></div>
          <p className="text-sm text-muted">{status.kind === "late" ? fmt(m.lateDays, { n: -status.days }) : fmt(m.daysLeft, { n: status.days })}</p>
          <p className="text-sm text-muted">{last ? fmt(m.lastDone, { date: toIso(last.doneAt) }) : m.neverDone}</p>
        </section>
      </div>

      {write && (
        <section aria-labelledby="act-done-title" className="no-print card flex flex-col gap-3 p-6">
          <h2 id="act-done-title" className="h2">{m.doneTitle}</h2>
          <DoneForm m={m} id={activity.id} intervalMonths={activity.intervalMonths} today={today} />
        </section>
      )}

      <section aria-labelledby="act-history" className="card flex flex-col gap-4 p-6">
        <h2 id="act-history" className="h2">{m.history}</h2>
        {activity.completions.length === 0 ? (
          <p className="text-sm text-muted">{m.historyEmpty}</p>
        ) : (
          <table className="w-full border-collapse text-sm leading-5">
            <thead>
              <tr className="bg-fade-soft text-left text-brand-deep">
                <th className="rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.colDone}</th>
                <th className="px-2 py-2.5 font-semibold md:px-3">{m.colBy}</th>
                <th className="rounded-r-xl px-2 py-2.5 font-semibold md:px-3">{m.colNote}</th>
              </tr>
            </thead>
            <tbody>
              {activity.completions.map((c) => (
                <tr key={c.id} className="border-t border-line align-top first:border-t-0">
                  <td className="id px-2 py-3 whitespace-nowrap md:px-3">{toIso(c.doneAt)}</td>
                  <td className="px-2 py-3 md:px-3">{c.user?.name ?? m.unknownUser}</td>
                  <td className="px-2 py-3 break-words md:px-3">{c.note || "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {isAdmin(user.role) && (
        <section className="no-print card p-6">
          <details>
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-danger">{m.remove}</summary>
            <DeleteForm m={m} id={activity.id} />
          </details>
        </section>
      )}
    </>
  );
}
