import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { dayKey } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/checks/messages";
import { checkStatus, intervalLabel, readResults, resultText, summary } from "@/modules/checks/rules";
import { warnDaysFor } from "@/modules/checks/store";
import { requireModule } from "@/modules/guard";
import { ActiveButton, EditChecklistForm } from "../forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** En checklista: punkterna, när den ska göras nästa gång, och protokollen från de gånger den gjorts. */
export default async function ChecklistPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("checks");
  const m = messages[user.lang];
  const { id } = await params;
  const today = todayIso();
  const data = await withUnit(user.unitId, async () => {
    const checklist = await prisma.checklist.findFirst({
      where: { id },
      include: { owner: { select: { name: true } }, place: { select: { name: true } }, runs: { orderBy: { doneAt: "desc" }, take: 20, include: { doneBy: { select: { name: true } } } } },
    });
    if (!checklist) return null;
    return {
      checklist,
      warnDays: await warnDaysFor(user.unitId),
      people: await prisma.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
      places: await prisma.place.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    };
  });
  if (!data) notFound();
  const { checklist, warnDays, people, places } = data;
  const nextAt = toIso(checklist.nextAt);
  const status = checkStatus(nextAt, today, warnDays, m, checklist.interval);
  const last = checklist.runs[0];
  const facts: [string, string][] = [
    [m.interval, intervalLabel(checklist.interval, m)],
    [m.owner, checklist.owner?.name ?? m.noOwner],
    [m.place, checklist.place?.name ?? m.noPlace],
    ...(checklist.note ? ([[m.note, checklist.note]] as [string, string][]) : []),
  ];

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={checklist.name} summary={`${intervalLabel(checklist.interval, m)} · ${fmt(m.itemsCount, { n: checklist.items.length })}`}>
        <Link href="/checks" className="btn-on-fade">{m.back}</Link>
        {canWrite(user.role) && checklist.active && <Link href={`/checks/${checklist.id}/run`} className="btn-light">{m.doCheck}</Link>}
      </Hero>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="chk-details-title" className="card flex min-w-0 flex-[999_1_420px] flex-col gap-4 p-6">
          <h2 id="chk-details-title" className="h2">{m.details}</h2>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
            {facts.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="min-w-0 font-medium break-words whitespace-pre-line">{value}</dd>
              </div>
            ))}
          </dl>
          {checklist.viaQr && checklist.place && <p className="text-sm font-semibold text-brand-deep">{fmt(m.qrOn, { place: checklist.place.name })}</p>}
          <div>
            <h3 className="pb-2 text-[17px] leading-6 font-semibold">{m.itemsTitle}</h3>
            <ol className="flex list-decimal flex-col gap-1 pl-6">
              {checklist.items.map((text) => <li key={text} className="break-words">{text}</li>)}
            </ol>
          </div>
          {isAdmin(user.role) && (
            <details className="no-print rounded-2xl bg-surface-2 px-4">
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.edit}</summary>
              <EditChecklistForm
                m={m} id={checklist.id} people={people} places={places} today={today}
                checklist={{ name: checklist.name, note: checklist.note, items: checklist.items, interval: checklist.interval, nextAt, ownerId: checklist.ownerId, placeId: checklist.placeId, viaQr: checklist.viaQr }}
              />
            </details>
          )}
        </section>

        <section aria-labelledby="chk-next-title" className="bg-soft-card flex min-w-0 flex-[1_1_280px] flex-col gap-3 rounded-2xl p-6">
          <h2 id="chk-next-title" className="h2 text-brand-deep">{m.nextTitle}</h2>
          {checklist.active ? (
            <>
              <p className="id text-[32px] leading-[40px] font-bold text-brand-deep">{nextAt}</p>
              <div><Chip tone={status.tone}>{status.label}</Chip></div>
              <p className="text-sm text-muted">{status.kind === "late" ? fmt(m.lateDays, { n: -status.days }) : fmt(m.daysLeft, { n: status.days })}</p>
            </>
          ) : (
            <div><Chip tone="neutral">{m.statusOff}</Chip></div>
          )}
          <p className="text-sm text-muted">{last ? fmt(m.lastDone, { date: dayKey(last.doneAt) }) : m.neverDone}</p>
        </section>
      </div>

      <section aria-labelledby="chk-history-title" className="card flex flex-col gap-4 p-6">
        <h2 id="chk-history-title" className="h2">{m.history}</h2>
        {checklist.runs.length === 0 ? (
          <p className="text-sm text-muted">{m.historyEmpty}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {checklist.runs.map((run) => {
              const results = readResults(run.results);
              const n = summary(results);
              return (
                <li key={run.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                  <span className="id whitespace-nowrap">{dayKey(run.doneAt)}</span>
                  <span className="min-w-0 flex-1 basis-40 text-sm">{run.doneBy?.name ?? (run.doneByName ? fmt(m.viaQrBy, { name: run.doneByName }) : m.qrActor)}</span>
                  <Chip tone={n.issue ? "danger" : "ok"}>{n.issue ? resultText(results, m) : m.resultAllOk}</Chip>
                  <Link href={`/checks/runs/${run.id}`} className="btn-text text-sm">{m.openProtocol}</Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {isAdmin(user.role) && (
        <section className="no-print card p-6">
          <ActiveButton m={m} id={checklist.id} active={checklist.active} />
        </section>
      )}
    </>
  );
}
