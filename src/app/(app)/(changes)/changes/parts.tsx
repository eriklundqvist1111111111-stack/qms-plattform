"use client";

import { useActionState, useState } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { ChangeMessages } from "@/modules/changes/messages";
import type { Assessment } from "@/modules/changes/rules";
import { approve, assess, createChange, editChange, finish, followUp, reject, type FormState } from "./actions";

const START: FormState = { error: null };
type Option = { id: string; name: string };
type Proposal = { title: string; what: string; why: string; plannedAt: string; responsibleId: string };

function Message({ state, saved }: { state: FormState; saved?: string }) {
  if (state.error) return <p role="alert" className="font-semibold text-danger">{state.error}</p>;
  return state.done && saved ? <p role="status" className="font-semibold text-ok">{saved}</p> : null;
}

/** Förslaget: vad som ska ändras, varför, när, och vem som håller i det. */
export function ProposalForm({ m, people, id, change }: { m: ChangeMessages; people: Option[]; id?: string; change?: Proposal }) {
  const [state, action, pending] = useActionState(id ? editChange.bind(null, id) : createChange, START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4">
      <div>
        <label htmlFor="change-title" className="label">{m.fieldTitle}</label>
        <input id="change-title" name="title" defaultValue={change?.title} required minLength={3} maxLength={150} className="field" aria-describedby="change-title-help" />
        <p id="change-title-help" className="pt-1.5 text-[13px] text-muted">{m.titleHelp}</p>
      </div>
      <div>
        <label htmlFor="change-what" className="label">{m.fieldWhat}</label>
        <textarea id="change-what" name="what" defaultValue={change?.what} required minLength={3} maxLength={3000} rows={3} className="field" />
      </div>
      <div>
        <label htmlFor="change-why" className="label">{m.fieldWhy}</label>
        <textarea id="change-why" name="why" defaultValue={change?.why} maxLength={3000} rows={2} className="field" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="change-planned" className="label">{m.fieldPlanned}</label>
          <input id="change-planned" name="plannedAt" type="date" defaultValue={change?.plannedAt} className="field" />
        </div>
        <div>
          <label htmlFor="change-responsible" className="label">{m.fieldResponsible}</label>
          <select id="change-responsible" name="responsibleId" defaultValue={change?.responsibleId ?? ""} className="field">
            <option value="">{m.noResponsible}</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      </div>
      <Message state={state} saved={id ? m.saved : undefined} />
      <button type="submit" disabled={pending} className={`${id ? "btn-secondary" : "btn-primary"} self-start`}>{id ? m.save : m.create}</button>
    </form>
  );
}

/** Bedömningen: Ja eller Nej per fråga, och vad som behöver göras där svaret är Ja. */
export function AssessForm({ m, id, questions, value, riskNote }: { m: ChangeMessages; id: string; questions: { key: string; label: string; help: string }[]; value: Assessment; riskNote: string }) {
  const [state, action, pending] = useActionState(assess.bind(null, id), START);
  const [answers, setAnswers] = useState<Record<string, string>>(Object.fromEntries(questions.map((q) => [q.key, value[q.key]?.answer ?? ""])));
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-5">
      {questions.map((q) => (
        // Linjen ligger utanför fältgruppen: annars hamnar frågan mitt på den.
        <div key={q.key} className="border-t border-line pt-4 first:border-t-0 first:pt-0">
        <fieldset className="flex flex-col gap-1">
          <legend className="font-semibold">{q.label}</legend>
          <p className="text-[13px] text-muted">{q.help}</p>
          <div className="flex flex-wrap gap-x-6">
            {(["yes", "no"] as const).map((a) => (
              <label key={a} className="flex min-h-12 items-center gap-3">
                <input type="radio" name={`a-${q.key}`} value={a} required checked={answers[q.key] === a} onChange={() => setAnswers((prev) => ({ ...prev, [q.key]: a }))} className="size-5 accent-[var(--color-brand)]" />
                {a === "yes" ? m.yes : m.no}
              </label>
            ))}
          </div>
          {answers[q.key] === "yes" && (
            <div>
              <label htmlFor={`t-${q.key}`} className="label">{m.todoLabel}</label>
              <input id={`t-${q.key}`} name={`t-${q.key}`} defaultValue={value[q.key]?.todo} required minLength={3} maxLength={300} className="field" />
            </div>
          )}
        </fieldset>
        </div>
      ))}
      <div className="border-t border-line pt-4">
        <label htmlFor="change-risk" className="label">{m.riskNote}</label>
        <textarea id="change-risk" name="riskNote" defaultValue={riskNote} maxLength={3000} rows={2} className="field" aria-describedby="change-risk-help" />
        <p id="change-risk-help" className="pt-1.5 text-[13px] text-muted">{m.riskNoteHelp}</p>
      </div>
      <Message state={state} saved={m.saved} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.assessSave}</button>
    </form>
  );
}

/** Godkännandet: lösenordet är underskriften. */
export function ApproveForm({ m, id, demo }: { m: ChangeMessages; id: string; demo: boolean }) {
  const [state, action, pending] = useActionState(approve.bind(null, id), START);
  return (
    <form key={state.done} onSubmit={keepOnError(action)} aria-busy={pending} className="flex max-w-xl flex-col gap-3">
      <p className="text-sm text-muted">{m.approveLead}</p>
      <div>
        <label htmlFor="change-password" className="label">{m.password}</label>
        <input id="change-password" name="password" type="password" autoComplete="current-password" required maxLength={200} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{demo ? m.passwordDemo : m.passwordHelp}</p>
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.approve}</button>
    </form>
  );
}

/** Avslår ändringen, med en orsak. */
export function RejectForm({ m, id }: { m: ChangeMessages; id: string }) {
  const [state, action, pending] = useActionState(reject.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex max-w-xl flex-col gap-3 pt-3 pb-4">
      <div>
        <label htmlFor="change-reject" className="label">{m.rejectReason}</label>
        <textarea id="change-reject" name="reason" required minLength={3} maxLength={1000} rows={2} className="field" />
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.reject}</button>
    </form>
  );
}

/** Ändringen är genomförd: välj dagen den ska följas upp. */
export function FinishForm({ m, id, followUpAt, today }: { m: ChangeMessages; id: string; followUpAt: string; today: string }) {
  const [state, action, pending] = useActionState(finish.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex max-w-xl flex-col gap-3">
      <p className="text-muted">{m.finishLead}</p>
      <div>
        <label htmlFor="change-follow-at" className="label">{m.finishFollowUp}</label>
        <input id="change-follow-at" name="followUpAt" type="date" defaultValue={followUpAt} min={today} required className="field" aria-describedby="change-follow-at-help" />
        <p id="change-follow-at-help" className="pt-1.5 text-[13px] text-muted">{m.finishFollowUpHelp}</p>
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.finish}</button>
    </form>
  );
}

/** Uppföljningen: blev det som tänkt, och vad man såg. */
export function FollowUpForm({ m, id }: { m: ChangeMessages; id: string }) {
  const [state, action, pending] = useActionState(followUp.bind(null, id), START);
  const [ok, setOk] = useState("");
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex max-w-xl flex-col gap-3">
      <fieldset className="flex flex-col">
        <legend className="font-semibold">{m.followLead}</legend>
        {(["yes", "no"] as const).map((a) => (
          <label key={a} className="flex min-h-12 items-center gap-3">
            <input type="radio" name="ok" value={a} required checked={ok === a} onChange={() => setOk(a)} className="size-5 accent-[var(--color-brand)]" />
            {a === "yes" ? m.followYes : m.followNo}
          </label>
        ))}
      </fieldset>
      {ok === "no" && <p className="text-sm text-muted">{m.followNoHelp}</p>}
      <div>
        <label htmlFor="change-follow-note" className="label">{m.followNote}</label>
        <textarea id="change-follow-note" name="note" required minLength={3} maxLength={2000} rows={3} className="field" />
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.followSave}</button>
    </form>
  );
}
