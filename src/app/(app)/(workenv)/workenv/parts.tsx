"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { WorkEnvMessages } from "@/modules/workenv/messages";
import { ANSWERS, type Answer } from "@/modules/workenv/rules";
import { acknowledge, adopt, createAssignment, end, reopen, savePart, saveSafetyRep, submitReview, type FormState } from "./actions";

const START: FormState = { error: null };
type M = WorkEnvMessages;
type Option = { id: string; name: string };

/** En del av policyn: texten (förslaget från början) och om delen är klar. */
export function PartForm({ m, partKey, text, done }: { m: M; partKey: string; text: string; done: boolean }) {
  const [state, action, pending] = useActionState(savePart, START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <input type="hidden" name="key" value={partKey} />
      <textarea name="text" aria-labelledby={`part-${partKey}-title`} defaultValue={text} rows={7} maxLength={6000} required className="field" />
      <label className="flex min-h-12 items-center gap-3 font-semibold">
        <input type="checkbox" name="done" value="1" defaultChecked={done} className="size-5 shrink-0 accent-[var(--color-brand)]" />
        {m.partDone}
      </label>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.partSave}</button>
    </form>
  );
}

export function AdoptForm({ m }: { m: M }) {
  const [state, action, pending] = useActionState(adopt, START);
  return (
    <form action={action} aria-busy={pending} className="flex flex-col gap-2">
      <p className="text-sm text-muted">{m.adoptHelp}</p>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.adopt}</button>
    </form>
  );
}

export function ReopenButton({ m }: { m: M }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-1">
      <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => reopen())} className="btn-secondary self-start">{m.reopen}</button>
      <p className="text-[13px] text-muted">{m.reopenHelp}</p>
    </div>
  );
}

/** Vem som är skyddsombud: ett eget, ett regionalt eller inget. */
export function RepForm({ m, rep }: { m: M; rep: { kind: string; name: string; contact: string } | null }) {
  const [state, action, pending] = useActionState(saveSafetyRep, START);
  const [kind, setKind] = useState(rep?.kind ?? "");
  const kinds = [["own", m.repKindOwn], ["regional", m.repKindRegional], ["none", m.repKindNone]] as const;
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <fieldset className="flex flex-col">
        <legend className="label">{m.repKind}</legend>
        {kinds.map(([value, text]) => (
          <label key={value} className="flex min-h-12 items-center gap-3">
            <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="size-5 shrink-0 accent-[var(--color-brand)]" />
            {text}
          </label>
        ))}
      </fieldset>
      {kind !== "none" && kind !== "" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="rep-name" className="label">{m.repName}</label>
            <input id="rep-name" name="name" defaultValue={rep?.name} maxLength={120} className="field" />
          </div>
          <div>
            <label htmlFor="rep-contact" className="label">{m.repContact}</label>
            <input id="rep-contact" name="contact" defaultValue={rep?.contact} maxLength={200} className="field" />
            <p className="pt-1.5 text-[13px] text-muted">{m.repContactHelp}</p>
          </div>
        </div>
      )}
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.save}</button>
    </form>
  );
}

/** En ny fördelning: vem, roll, vem som fördelar, var, vilka uppgifter, från när, och bekräftelsen. */
export function AssignmentForm({ m, people, tasks, today, me }: { m: M; people: Option[]; tasks: { key: string; label: string }[]; today: string; me: string }) {
  const [state, action, pending] = useActionState(createAssignment, START);
  const [assignee, setAssignee] = useState("");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) {
      ref.current?.reset();
      setAssignee("");
    }
  }, [state.done]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4 pb-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="as-person" className="label">{m.assignee}</label>
          <select id="as-person" name="assigneeId" value={assignee} onChange={(e) => setAssignee(e.target.value)} className="field">
            <option value="">{m.assigneeNotInApp}</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        {assignee === "" && (
          <div>
            <label htmlFor="as-name" className="label">{m.assigneeName}</label>
            <input id="as-name" name="assigneeName" maxLength={100} className="field" />
            <p className="pt-1.5 text-[13px] text-muted">{m.assigneeNameHelp}</p>
          </div>
        )}
        <div>
          <label htmlFor="as-role" className="label">{m.assigneeRole}</label>
          <input id="as-role" name="assigneeRole" required maxLength={100} className="field" />
          <p className="pt-1.5 text-[13px] text-muted">{m.assigneeRoleHelp}</p>
        </div>
        <div>
          <label htmlFor="as-by" className="label">{m.assignedBy}</label>
          <input id="as-by" name="assignedBy" required defaultValue={me} maxLength={100} className="field" />
          <p className="pt-1.5 text-[13px] text-muted">{m.assignedByHelp}</p>
        </div>
        <div>
          <label htmlFor="as-area" className="label">{m.area}</label>
          <input id="as-area" name="area" required defaultValue={m.areaDefault} maxLength={100} className="field" />
          <p className="pt-1.5 text-[13px] text-muted">{m.areaHelp}</p>
        </div>
        <div>
          <label htmlFor="as-from" className="label">{m.validFrom}</label>
          <input id="as-from" name="validFrom" type="date" required defaultValue={today} className="field" />
        </div>
      </div>
      <fieldset className="flex flex-col">
        <legend className="label">{m.taskList}</legend>
        {tasks.map((t) => (
          <label key={t.key} className="flex min-h-12 items-center gap-3">
            <input type="checkbox" name="tasks" value={t.key} className="size-5 shrink-0 accent-[var(--color-brand)]" />
            {t.label}
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor="as-other" className="label">{m.otherTasks}</label>
        <textarea id="as-other" name="otherTasks" rows={2} maxLength={2000} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.otherTasksHelp}</p>
      </div>
      <label className="flex min-h-12 items-start gap-3 font-semibold">
        <input type="checkbox" name="confirmed" value="1" className="mt-1 size-5 shrink-0 accent-[var(--color-brand)]" />
        {m.confirm}
      </label>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.createAssignment}</button>
    </form>
  );
}

export function AckButton({ m, id }: { m: M; id: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-1.5 rounded-xl bg-brand-soft p-3.5">
      <p className="text-sm text-brand-deep">{m.acknowledgeHelp}</p>
      <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => acknowledge(id))} className="btn-primary self-start">{m.acknowledge}</button>
    </div>
  );
}

export function EndButton({ m, id }: { m: M; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      title={m.endHelp}
      onClick={() => {
        if (window.confirm(m.confirmEnd)) start(() => end(id));
      }}
      className="min-h-12 text-sm font-semibold text-danger underline"
    >
      {m.endAssignment}
    </button>
  );
}

const ON = "border-brand bg-brand text-on-brand";
const OFF = "border-line bg-card text-ink hover:border-brand";

/** Den årliga uppföljningen: varje punkt får OK, Brist eller Gäller inte. En brist kan få en anteckning. */
export function ReviewForm({ m, points }: { m: M; points: string[] }) {
  const [state, action, pending] = useActionState(submitReview, START);
  const [answers, setAnswers] = useState<(Answer | null)[]>(() => points.map(() => null));
  const label: Record<Answer, string> = { ok: m.ok, issue: m.issue, na: m.na };
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <ol className="flex flex-col gap-3">
        {points.map((text, i) => (
          <li key={i} className="card min-w-0 p-5" data-testid="review-point">
            <fieldset className="flex min-w-0 flex-col gap-3">
              <legend className="sr-only">{m.point.replace("{n}", String(i + 1))}</legend>
              <p className="leading-snug font-semibold" id={`rp-${i}`}>{i + 1}. {text}</p>
              <input type="hidden" name={`a${i}`} value={answers[i] ?? ""} />
              <div className="grid max-w-lg grid-cols-3 gap-2" role="group" aria-labelledby={`rp-${i}`}>
                {ANSWERS.map((a) => (
                  <button key={a} type="button" aria-pressed={answers[i] === a} onClick={() => setAnswers((list) => list.map((v, j) => (j === i ? a : v)))} className={`min-h-12 rounded-xl border-2 px-1 text-[15px] leading-tight font-semibold ${answers[i] === a ? ON : OFF}`}>
                    {label[a]}
                  </button>
                ))}
              </div>
              {answers[i] === "issue" && (
                <div>
                  <label htmlFor={`rn-${i}`} className="label">{m.issueNote}</label>
                  <input id={`rn-${i}`} name={`n${i}`} maxLength={1000} className="field" />
                </div>
              )}
            </fieldset>
          </li>
        ))}
      </ol>
      <div className="card p-5">
        <label htmlFor="review-note" className="label">{m.reviewNote}</label>
        <input id="review-note" name="note" maxLength={1000} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.reviewNoteHelp}</p>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.reviewSave}</button>
    </form>
  );
}
