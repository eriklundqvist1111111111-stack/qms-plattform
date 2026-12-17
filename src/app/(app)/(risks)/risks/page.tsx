import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { linkedTo } from "@/modules/hook-registry";
import { riskAreas } from "@/modules/risks/areas";
import { messages } from "@/modules/risks/messages";
import { LEVEL_TONE, LEVELS, levelOf, reviewStatus, riskSourceKey, type Level } from "@/modules/risks/rules";
import { loadRisks, warnDaysFor } from "@/modules/risks/store";
import { OwnRiskEdit, OwnRiskNew, RemoveOwn, ReviewForm } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Riskbedömningen: områdena med läget, de egna riskerna och genomgången. */
export default async function RisksPage() {
  const user = await requireModule("risks");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const areas = riskAreas(user.pack);
  const { data, warnDays, linked } = await withUnit(user.unitId, async () => ({ data: await loadRisks(areas), warnDays: await warnDaysFor(user.unitId), linked: await linkedTo(user, "risks", lang) }));
  // Riskens namn, för det som andra moduler har kopplat till riskerna (t.ex. avvikelser).
  const questions = new Map(areas.flatMap((a) => a.questions.map((q) => [q.key, q.text[lang]] as const)));
  const riskName = new Map<string, string>([...data.own.map((r) => [r.id, r.title ?? ""] as const), ...[...data.byKey.entries()].map(([key, r]) => [r.id, questions.get(key) ?? ""] as const)]);
  const linkedRows = linked.flatMap((l) => l.rows.filter((r) => riskName.get(r.subjectId)).map((r) => ({ ...r, risk: riskName.get(r.subjectId)! })));
  const write = canWrite(user.role);
  const admin = isAdmin(user.role);
  const n = data.levels;
  const any = n.HIGH + n.MEDIUM + n.LOW > 0;
  const risksLine = any ? fmt(m.risksLine, { high: n.HIGH, medium: n.MEDIUM, low: n.LOW }) : m.risksNone;
  const count: Record<Level, string> = { HIGH: m.countHigh, MEDIUM: m.countMedium, LOW: m.countLow };
  const riskWord: Record<Level, string> = { HIGH: m.riskHigh, MEDIUM: m.riskMedium, LOW: m.riskLow };
  const actionText = (riskId: string) => {
    const a = data.actionBySource.get(riskSourceKey(riskId));
    return a && !a.doneAt ? fmt(m.openAction, { title: a.dueDate ? fmt(m.openActionDue, { title: a.title, day: formatDay(a.dueDate, now, lang) }) : a.title }) : null;
  };
  const last = data.reviews[0];
  const review = last ? reviewStatus(todayIso(last.doneAt), todayIso(now), warnDays) : null;
  const next = areas.find((a, i) => data.areas[i]!.answered < data.areas[i]!.total);
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={areas.length ? fmt(m.summary, { answered: data.total - data.left, total: data.total, risks: risksLine }) : risksLine}>
        <Link href="/risks/print" className="btn-on-fade">{m.print}</Link>
        {write && next && <Link href={`/risks/${next.slug}`} className="btn-light">{fmt(m.nextArea, { name: next.name[lang] })}</Link>}
      </Hero>

      {areas.length > 0 && (
        <section aria-labelledby="risk-areas-title" className="card flex flex-col gap-2 p-6">
          <h2 id="risk-areas-title" className="h2">{m.areasTitle}</h2>
          <ol className="flex flex-col divide-y divide-line">
            {areas.map((a, i) => {
              const s = data.areas[i]!;
              return (
                <li key={a.slug}>
                  <Link href={`/risks/${a.slug}`} className="-mx-3 flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl px-3 py-3 hover:bg-surface-2">
                    <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-sm font-bold text-brand-deep">{i + 1}</span>
                    <span className="flex min-w-0 flex-1 basis-48 flex-col gap-0.5">
                      <b className="font-semibold">{a.name[lang]}</b>
                      <small className="text-[13px] leading-[18px] text-muted">{fmt(m.answeredOf, { n: s.answered, total: s.total })}</small>
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      {LEVELS.map((l) => s.levels[l] > 0 && <Chip key={l} tone={LEVEL_TONE[l]}>{fmt(count[l], { n: s.levels[l] })}</Chip>)}
                      <Chip tone={s.answered === 0 ? "neutral" : s.answered < s.total ? "info" : "brand"}>{s.answered === 0 ? m.statusTodo : s.answered < s.total ? m.statusStarted : m.statusDone}</Chip>
                    </span>
                    <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {linkedRows.length > 0 && (
        <section aria-labelledby="risk-linked-title" className="card flex flex-col gap-3 p-6">
          <div className="flex flex-col gap-0.5">
            <h2 id="risk-linked-title" className="h2">{m.linkedTitle}</h2>
            <p className="max-w-[75ch] text-sm text-muted">{m.linkedLead}</p>
          </div>
          <ul className="flex flex-col divide-y divide-line">
            {linkedRows.slice(0, 20).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <div className="flex min-w-0 flex-1 basis-56 flex-col">
                  <Link href={r.href} className="font-semibold break-words hover:underline">{r.title}: {r.detail}</Link>
                  <span className="text-sm text-muted">{r.risk}</span>
                </div>
                <span className="text-sm text-muted">{r.day}</span>
                <Chip tone={r.open ? "brand" : "ok"}>{r.open ? m.linkedOpen : m.linkedClosed}</Chip>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="risk-own-title" className="card flex flex-col gap-3 p-6">
        <div className="flex flex-col gap-0.5">
          <h2 id="risk-own-title" className="h2">{m.ownTitle}</h2>
          <p className="text-sm text-muted">{m.ownLead}</p>
        </div>
        {data.own.length === 0 ? (
          <p className="text-muted">{m.ownEmpty}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {data.own.map((r) => {
              const level = levelOf(r);
              const action = actionText(r.id);
              return (
                <li key={r.id} className="flex flex-col gap-1.5 py-3.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <b className="min-w-0 flex-1 basis-56 font-semibold break-words">{r.title}</b>
                    {level && <Chip tone={LEVEL_TONE[level]}>{riskWord[level]}</Chip>}
                  </div>
                  {r.note && <p className="text-sm leading-5 text-muted">{r.note}</p>}
                  {action && <p className="text-sm leading-5">{action}</p>}
                  {write && (
                    <details className="rounded-2xl bg-surface-2 px-4">
                      <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.change}</summary>
                      <OwnRiskEdit riskId={r.id} m={m} saved={{ answer: r.answer, probability: r.probability, consequence: r.consequence, note: r.note }} openAction={action} suggestion={r.title ?? ""} people={data.people} me={user.id} readOnly={false} />
                      {admin && <RemoveOwn m={m} riskId={r.id} />}
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {write && (
          <details className="rounded-2xl bg-surface-2 px-4">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {m.addOwn}</summary>
            <OwnRiskNew m={m} people={data.people} me={user.id} />
          </details>
        )}
      </section>

      <section id="review" aria-labelledby="risk-review-title" className="bg-soft-card flex scroll-mt-24 flex-col gap-3 rounded-2xl p-6">
        <h2 id="risk-review-title" className="h2 text-brand-deep">{m.reviewTitle}</h2>
        {last && review ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span>
              {fmt(m.reviewLast, { day: formatDay(last.doneAt, now, lang), name: last.doneByName || m.someone })}{" "}
              {fmt(review.kind === "late" ? m.reviewLate : m.reviewNext, { day: formatDay(fromIso(review.nextAt), now, lang) })}
            </span>
            <Chip tone={review.kind === "late" ? "danger" : review.kind === "soon" ? "brand" : "neutral"}>
              {review.kind === "late" ? m.statusLate : review.kind === "soon" ? (review.days === 0 ? m.statusToday : fmt(m.statusSoon, { n: review.days })) : m.statusPlanned}
            </Chip>
          </p>
        ) : (
          <p>{m.reviewNever}</p>
        )}
        {admin && <div className="rounded-2xl bg-card p-4"><ReviewForm m={m} /></div>}
        {data.reviews.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <h3 className="caption">{m.reviewHistory}</h3>
            <ul className="flex flex-col gap-1 text-sm">
              {data.reviews.map((r) => (
                <li key={r.id}>
                  <b className="font-semibold">{formatDay(r.doneAt, now, lang)}</b> · {r.doneByName || m.someone} · {fmt(m.reviewRow, { high: r.high, medium: r.medium, low: r.low })}
                  {r.note ? ` · ${r.note}` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}
