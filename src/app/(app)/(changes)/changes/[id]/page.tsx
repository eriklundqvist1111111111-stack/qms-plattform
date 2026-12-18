import { dayKey } from "@/core/format";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso, toIso, todayIso } from "@/core/dates";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { changesContent } from "@/modules/changes/content-for";
import { messages } from "@/modules/changes/messages";
import { assessmentOf, canApprove, canDrive, changeNo, FOLLOW_UP_DAYS, stageLabel, stageTone } from "@/modules/changes/rules";
import { adminCount, changeActions, loadChange, loadPeople } from "@/modules/changes/store";
import { requireModule } from "@/modules/guard";
import { ApproveForm, AssessForm, FinishForm, FollowUpForm, ProposalForm, RejectForm } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** En ändring, steg för steg: förslaget, bedömningen, godkännandet och det som ska göras. */
export default async function ChangePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("changes");
  const m = messages[user.lang];
  const { id } = await params;
  const data = await withUnit(user.unitId, async () => {
    const change = await loadChange(id.slice(0, 40));
    return change ? { change, actions: await changeActions(change.id), people: await loadPeople(), admins: await adminCount() } : null;
  });
  if (!data) notFound();
  const { change, actions, people, admins } = data;
  const admin = isAdmin(user.role);
  const write = canWrite(user.role);
  const stage = change.stage;
  const open = stage === "proposed" || stage === "assessed";
  const mine = change.proposedById === user.id;
  const assessment = assessmentOf(change.assessment);
  const questions = changesContent(user.pack).questions.map((q) => ({ key: q.key, label: q.label[user.lang], help: q.help[user.lang] }));
  const assessed = change.assessedAt !== null;
  const done = actions.filter((a) => a.doneAt).length;
  // Var i stegen ändringen står: 1 förslag, 2 bedömning, 3 godkännande, 4 genomförande.
  const now = stage === "proposed" ? 2 : stage === "assessed" ? 3 : stage === "doing" ? 4 : stage === "followup" ? 5 : 6;
  const steps = [m.step1, m.step2, m.step3, m.step4, m.step5];
  const today = todayIso();
  const drives = canDrive({ id: user.id, isAdmin: admin, canWrite: write }, change);
  const approved = stage === "doing" || stage === "followup" || stage === "closed";
  const followDay = change.followUpAt ? toIso(change.followUpAt) : null;

  return (
    <>
      <Hero eyebrow={`${m.eyebrow} · ${changeNo(change.number)}`} title={change.title} summary={stageLabel(stage, m)}>
        <Link href="/changes" className="btn-on-fade">{m.back}</Link>
      </Hero>

      {stage !== "rejected" && (
        <section aria-labelledby="change-steps-title" className="card flex flex-col gap-3 p-6">
          <h2 id="change-steps-title" className="h2">{m.stepsTitle}</h2>
          <ol className="grid gap-2 sm:grid-cols-5">
            {steps.map((label, i) => {
              const n = i + 1;
              const state = n < now ? m.stepDone : n === now ? m.stepNow : m.stepLater;
              return (
                <li key={label} aria-current={n === now ? "step" : undefined} className={`flex flex-col rounded-2xl px-4 py-3 ${n === now ? "bg-brand-soft" : "bg-surface-2"}`}>
                  <span className="font-semibold">{n}. {label}</span>
                  <span className="text-sm text-muted">{state}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {stage === "rejected" && (
        <section aria-labelledby="change-rejected-title" className="card flex flex-col gap-2 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="change-rejected-title" className="h2">{m.stageRejected}</h2>
            <Chip tone="neutral">{m.stageRejected}</Chip>
          </div>
          <p className="break-words whitespace-pre-line">{fmt(m.rejectedBy, { day: change.rejectedAt ? dayKey(change.rejectedAt) : "–", reason: change.rejectReason || "–" })}</p>
        </section>
      )}

      <section aria-labelledby="change-proposal-title" className="card flex flex-col gap-4 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="change-proposal-title" className="h2">{m.proposalTitle}</h2>
          <Chip tone={stageTone(stage)}>{stageLabel(stage, m)}</Chip>
        </div>
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
          <div className="contents"><dt className="text-sm text-muted">{m.fieldWhat}</dt><dd className="min-w-0 font-medium break-words whitespace-pre-line">{change.what}</dd></div>
          <div className="contents"><dt className="text-sm text-muted">{m.fieldWhy}</dt><dd className="min-w-0 font-medium break-words whitespace-pre-line">{change.why || "–"}</dd></div>
          <div className="contents"><dt className="text-sm text-muted">{m.colPlanned}</dt><dd className="id font-medium">{change.plannedAt ? toIso(change.plannedAt) : m.noDate}</dd></div>
          <div className="contents"><dt className="text-sm text-muted">{m.colResponsible}</dt><dd className="font-medium">{change.responsible?.name ?? m.noResponsible}</dd></div>
        </dl>
        <p className="text-sm text-muted">{fmt(m.proposedBy, { name: change.proposedByName || "–", day: dayKey(change.createdAt) })}</p>
        {/* Uppföljningen visade att det inte blev som tänkt: ändringen bedöms om. */}
        {open && change.followUpOk === false && <p role="note" className="rounded-2xl bg-surface-2 px-4 py-3 font-semibold break-words">{fmt(m.followBack, { note: change.followUpNote })}</p>}
        {open && write && (mine || admin) && (
          <details className="no-print rounded-2xl bg-surface-2 px-4">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.edit}</summary>
            <div className="pb-4">
              <ProposalForm m={m} people={people} id={change.id} change={{ title: change.title, what: change.what, why: change.why, plannedAt: change.plannedAt ? toIso(change.plannedAt) : "", responsibleId: change.responsibleId ?? "" }} />
            </div>
          </details>
        )}
      </section>

      <section aria-labelledby="change-assess-title" className="card flex flex-col gap-4 p-6">
        <h2 id="change-assess-title" className="h2">{m.assessTitle}</h2>
        {assessed ? (
          <>
            <dl className="flex flex-col gap-3">
              {questions.map((q) => {
                const a = assessment[q.key];
                return (
                  <div key={q.key}>
                    <dt className="text-sm text-muted">{q.label}</dt>
                    <dd className="font-medium break-words">{!a ? "–" : a.answer === "yes" ? fmt(m.answerYes, { todo: a.todo }) : m.answerNo}</dd>
                  </div>
                );
              })}
              {change.riskNote && (
                <div>
                  <dt className="text-sm text-muted">{m.riskNote}</dt>
                  <dd className="font-medium break-words whitespace-pre-line">{change.riskNote}</dd>
                </div>
              )}
            </dl>
            <p className="text-sm text-muted">{fmt(m.assessedBy, { name: change.assessedByName || "–", day: dayKey(change.assessedAt!) })}</p>
            {open && admin && (
              <details className="no-print rounded-2xl bg-surface-2 px-4">
                <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.assessAgain}</summary>
                <div className="pb-4"><AssessForm m={m} id={change.id} questions={questions} value={assessment} riskNote={change.riskNote} /></div>
              </details>
            )}
          </>
        ) : admin && stage === "proposed" ? (
          <>
            <p className="max-w-[75ch] text-muted">{m.assessLead}</p>
            <div className="no-print"><AssessForm m={m} id={change.id} questions={questions} value={assessment} riskNote={change.riskNote} /></div>
          </>
        ) : (
          <p className="text-muted">{m.assessWait}</p>
        )}
      </section>

      {stage === "assessed" && (
        <section aria-labelledby="change-approve-title" className="card flex flex-col gap-4 p-6">
          <h2 id="change-approve-title" className="h2">{m.approveTitle}</h2>
          {canApprove({ id: user.id, isAdmin: admin }, change) ? (
            <div className="no-print flex flex-col gap-4">
              <ApproveForm m={m} id={change.id} demo={user.isDemo} />
              <details className="rounded-2xl bg-surface-2 px-4">
                <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.rejectTitle}</summary>
                <RejectForm m={m} id={change.id} />
              </details>
            </div>
          ) : (
            <>
              <p className="text-muted">{mine ? m.approveOwn : m.approveNeedsAdmin}</p>
              {mine && admin && admins < 2 && <p className="text-sm text-muted">{m.approveNoOther}</p>}
            </>
          )}
        </section>
      )}

      {approved && (
        <section aria-labelledby="change-doing-title" className="card flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="change-doing-title" className="h2">{m.doingTitle}</h2>
            {actions.length > 0 && <Chip tone={done === actions.length ? "ok" : "warn"}>{fmt(m.doingCount, { done, total: actions.length })}</Chip>}
          </div>
          <p className="text-sm text-muted">{fmt(m.approvedBy, { name: change.approvedByName || "–", day: change.approvedAt ? dayKey(change.approvedAt) : "–" })}</p>
          {actions.length === 0 ? (
            <p className="text-muted">{m.doingNone}</p>
          ) : (
            <>
              <p className="max-w-[75ch] text-muted">{m.doingLead}</p>
              <ul className="flex flex-col">
                {actions.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line py-2 first:border-t-0">
                    <span className="min-w-0 break-words">{a.title}</span>
                    <Chip tone={a.doneAt ? "ok" : "neutral"}>{a.doneAt ? m.actionDone : m.actionOpen}</Chip>
                  </li>
                ))}
              </ul>
              {stage === "doing" && <Link href="/plan" className="no-print btn-secondary self-start">{m.openPlan}</Link>}
            </>
          )}
          {stage === "doing" && drives && (
            <div className="no-print border-t border-line pt-4">
              {done === actions.length ? <FinishForm m={m} id={change.id} today={today} followUpAt={toIso(new Date(fromIso(today).getTime() + FOLLOW_UP_DAYS * 86_400_000))} /> : <p className="text-sm text-muted">{m.finishOpen}</p>}
            </div>
          )}
          {change.doneAt && <p className="text-sm text-muted">{fmt(m.doneBy, { day: dayKey(change.doneAt), name: change.doneByName || "–" })}</p>}
        </section>
      )}

      {(stage === "followup" || stage === "closed") && (
        <section aria-labelledby="change-follow-title" className="card flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="change-follow-title" className="h2">{m.followTitle}</h2>
            {stage === "closed" ? <Chip tone="ok">{m.stageClosed}</Chip> : followDay && followDay < today ? <Chip tone="danger">{fmt(m.followLate, { day: followDay })}</Chip> : null}
          </div>
          {stage === "closed" ? (
            <p className="break-words whitespace-pre-line">{fmt(m.closedBy, { day: change.closedAt ? dayKey(change.closedAt) : "–", name: change.closedByName || "–", note: change.followUpNote })}</p>
          ) : (
            <>
              {followDay && followDay >= today && <p className="text-muted">{fmt(m.followWait, { day: followDay })}</p>}
              {drives && <div className="no-print"><FollowUpForm m={m} id={change.id} /></div>}
            </>
          )}
        </section>
      )}
    </>
  );
}
