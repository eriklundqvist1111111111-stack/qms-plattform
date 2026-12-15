import type { Metadata } from "next";
import Link from "next/link";
import { Chip, type Tone } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { workEnvContent } from "@/modules/workenv/content-for";
import { messages } from "@/modules/workenv/messages";
import { dueStatus, repKnown } from "@/modules/workenv/rules";
import { loadWorkEnv, warnDaysFor } from "@/modules/workenv/store";
import { RepForm } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Arbetsmiljön: de fyra delarna med läget, och skyddsombudet. */
export default async function WorkEnvPage() {
  const user = await requireModule("workenv");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const today = todayIso(now);
  const content = workEnvContent(user.pack);
  const { data, warnDays } = await withUnit(user.unitId, async () => ({ data: await loadWorkEnv(), warnDays: await warnDaysFor(user.unitId) }));
  const day = (d: Date) => formatDay(d, now, lang);
  const admin = isAdmin(user.role);

  /** Läget för det som görs om varje år: på plats, snart eller försenat. */
  const yearly = (done: Date): { tone: Tone; label: string; late: boolean; next: string } => {
    const s = dueStatus(todayIso(done), today, warnDays);
    const next = day(fromIso(s.nextAt));
    if (s.kind === "late") return { tone: "danger", label: m.statusLate, late: true, next };
    if (s.kind === "soon") return { tone: "brand", label: s.days === 0 ? m.statusToday : fmt(m.statusSoon, { n: s.days }), late: false, next };
    return { tone: "ok", label: m.statusOk, late: false, next };
  };

  const policy = data.policy;
  const policyDue = policy?.adoptedAt ? yearly(policy.adoptedAt) : null;
  const active = data.assignments.filter((a) => !a.endedAt);
  const waiting = active.filter((a) => a.assigneeId && !a.acknowledgedAt).length;
  const review = data.reviews[0];
  const reviewDue = review ? yearly(review.doneAt) : null;
  const rep = data.rep;
  const repOk = repKnown(rep) || data.repUsers.length > 0;

  const cards: { key: string; title: string; short: string; href: string; chip: { tone: Tone; label: string }; text: string }[] = [
    {
      key: "policy", title: m.policyTitle, short: m.policyShort, href: "/workenv/policy",
      chip: policyDue ?? { tone: policy ? "info" : "neutral", label: policy ? m.statusStarted : m.statusTodo },
      text: policy?.adoptedAt && policyDue ? fmt(policyDue.late ? m.policyAdoptedLate : m.policyAdopted, { day: day(policy.adoptedAt), name: policy.adoptedByName || m.someone, next: policyDue.next }) : policy ? fmt(m.policyDraft, { n: policy.doneParts.length, total: content.policy.length }) : m.policyNone,
    },
    {
      key: "tasks", title: m.tasksTitle, short: m.tasksShort, href: "/workenv/tasks",
      chip: active.length === 0 ? { tone: "neutral", label: m.statusTodo } : waiting ? { tone: "info", label: m.statusWaiting } : { tone: "ok", label: m.statusOk },
      text: active.length === 0 ? m.tasksNone : `${active.length === 1 ? m.tasksCountOne : fmt(m.tasksCount, { n: active.length })}${waiting ? ` ${fmt(m.tasksWaiting, { n: waiting })}` : ""}`,
    },
    {
      key: "review", title: m.reviewTitle, short: m.reviewShort, href: "/workenv/review",
      chip: reviewDue ?? { tone: "neutral", label: m.statusTodo },
      text: review && reviewDue ? fmt(reviewDue.late ? m.reviewLastLate : m.reviewLast, { day: day(review.doneAt), name: review.doneByName || m.someone, next: reviewDue.next }) : m.reviewNever,
    },
  ];

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={m.lead} />
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((c) => (
          <section key={c.key} aria-labelledby={`we-${c.key}-title`} className="card flex min-w-0 flex-col gap-3 p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 id={`we-${c.key}-title`} className="h2">{c.title}</h2>
              <Chip tone={c.chip.tone}>{c.chip.label}</Chip>
            </div>
            <p className="text-sm text-muted">{c.short}</p>
            <p>{c.text}</p>
            <div className="mt-auto pt-1"><Link href={c.href} className="btn-secondary">{m.open}</Link></div>
          </section>
        ))}
        <section id="rep" aria-labelledby="we-rep-title" className="card flex min-w-0 scroll-mt-24 flex-col gap-3 p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 id="we-rep-title" className="h2">{m.repTitle}</h2>
            <Chip tone={repOk ? "ok" : "neutral"}>{repOk ? m.statusOk : m.statusTodo}</Chip>
          </div>
          <p className="text-sm text-muted">{m.repShort}</p>
          <p>
            {!rep ? m.repNone : rep.kind === "none" ? m.repNoRep : fmt(rep.kind === "own" ? m.repOwn : m.repRegional, { name: rep.name })}
            {rep && rep.kind !== "none" && rep.contact ? ` · ${rep.contact}` : ""}
          </p>
          {data.repUsers.length > 0 && <p className="text-sm text-muted">{fmt(m.repInApp, { names: data.repUsers.join(", ") })}</p>}
          {admin && (
            <details className="rounded-2xl bg-surface-2 px-4">
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.repChange}</summary>
              <RepForm m={m} rep={rep ? { kind: rep.kind, name: rep.name, contact: rep.contact } : null} />
            </details>
          )}
        </section>
      </div>
    </>
  );
}
