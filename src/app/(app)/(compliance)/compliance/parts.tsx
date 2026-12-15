"use client";

import { useActionState, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { ComplianceMessages } from "@/modules/compliance/messages";
import { JUDGEMENTS, statusLabel } from "@/modules/compliance/rules";
import { chooseLists, clearJudgement, judge, planRequirement, submitManagementReview, type FormState } from "./actions";

const START: FormState = { error: null };
type M = ComplianceMessages;

/** Vilka kravlistor företaget använder: en kryssruta per lista. */
export function ListsForm({ m, lists }: { m: M; lists: { key: string; name: string; short: string; on: boolean }[] }) {
  const [state, action, pending] = useActionState(chooseLists, START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <p className="text-sm text-muted">{m.chooseHelp}</p>
      <fieldset className="flex flex-col gap-1">
        <legend className="sr-only">{m.choose}</legend>
        {lists.map((l) => (
          <label key={l.key} className="flex min-h-12 items-start gap-3 py-2">
            <input type="checkbox" name="lists" value={l.key} defaultChecked={l.on} className="mt-0.5 size-5 shrink-0 accent-[var(--color-brand)]" />
            <span><b className="font-semibold">{l.name}</b><span className="block text-sm text-muted">{l.short}</span></span>
          </label>
        ))}
      </fieldset>
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.save}</button>
    </form>
  );
}

/** Företagets egen bedömning av ett krav: läget, och var underlaget finns eller varför. */
export function JudgeForm({ m, listKey, reqKey, own }: { m: M; listKey: string; reqKey: string; own: { status: string; note: string } | null }) {
  const [state, action, pending] = useActionState(judge.bind(null, listKey, reqKey), START);
  const [status, setStatus] = useState(own?.status ?? "");
  const id = `judge-${reqKey.replace(/\./g, "-")}`;
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <fieldset className="flex flex-col">
        <legend className="label">{m.status}</legend>
        <div className="flex flex-wrap gap-x-6">
          {JUDGEMENTS.map((v) => (
            <label key={v} className="flex min-h-12 items-center gap-3">
              <input type="radio" name="status" value={v} checked={status === v} onChange={() => setStatus(v)} required className="size-5 shrink-0 accent-[var(--color-brand)]" />
              {statusLabel(v, m)}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={`${id}-note`} className="label">{m.note}</label>
        <textarea id={`${id}-note`} name="note" defaultValue={own?.note} rows={2} maxLength={1000} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.noteHelp}</p>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.save}</button>
    </form>
  );
}

export function RemoveOwnButton({ m, listKey, reqKey }: { m: M; listKey: string; reqKey: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      onClick={() => {
        if (window.confirm(m.confirmRemove)) start(() => clearJudgement(listKey, reqKey));
      }}
      className="min-h-12 self-start text-left text-sm font-semibold text-danger underline"
    >
      {m.removeOwn}
    </button>
  );
}

/** Lägger kravet i handlingsplanen, och går dit. */
export function PlanButton({ m, listKey, reqKey }: { m: M; listKey: string; reqKey: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => planRequirement(listKey, reqKey))} className="btn-secondary self-start">{m.toPlan}</button>;
}

/**
 * Ledningens genomgång: dagen, vilka som var med, och för varje punkt på dagordningen siffrorna från appen,
 * en anteckning och besluten (ett per rad). Sist slutsatsen.
 */
export function ReviewForm({ m, today, earliest, points }: { m: M; today: string; earliest: string; points: { title: string; help: string; figures: string[] }[] }) {
  const [state, action, pending] = useActionState(submitManagementReview, START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <div className="card grid gap-3 p-5 md:grid-cols-[14rem_1fr]">
        <div>
          <label htmlFor="mr-day" className="label">{m.heldAt}</label>
          <input id="mr-day" name="heldAt" type="date" defaultValue={today} min={earliest} max={today} required className="field" />
        </div>
        <div>
          <label htmlFor="mr-attendees" className="label">{m.attendees}</label>
          <input id="mr-attendees" name="attendees" maxLength={500} required aria-describedby="mr-attendees-help" className="field" />
          <p id="mr-attendees-help" className="pt-1.5 text-[13px] text-muted">{m.attendeesHelp}</p>
        </div>
      </div>
      <p id="mr-decisions-help" className="rounded-xl bg-surface-2 px-4 py-3 text-sm">{m.decisionsHelp}</p>
      <ol className="flex flex-col gap-3">
        {points.map((p, i) => (
          <li key={i} className="card min-w-0 p-5" data-testid="agenda-point">
            <fieldset className="flex min-w-0 flex-col gap-3">
              <legend className="sr-only">{m.pointN.replace("{n}", String(i + 1))}</legend>
              <div>
                <h2 className="leading-snug font-semibold">{i + 1}. {p.title}</h2>
                <p className="text-sm text-muted">{p.help}</p>
              </div>
              <div className="rounded-xl bg-surface-2 px-4 py-3 text-sm">
                <p className="font-semibold">{m.figures}</p>
                {p.figures.length === 0 ? <p className="text-muted">{m.figuresNone}</p> : <ul className="flex flex-col gap-0.5">{p.figures.map((f, j) => <li key={j}>{f}</li>)}</ul>}
              </div>
              <div>
                <label htmlFor={`mr-n-${i}`} className="label">{m.pointNote}</label>
                <textarea id={`mr-n-${i}`} name={`n${i}`} rows={3} maxLength={3000} className="field" />
              </div>
              <div>
                <label htmlFor={`mr-d-${i}`} className="label">{m.pointDecisions}</label>
                <textarea id={`mr-d-${i}`} name={`d${i}`} rows={2} maxLength={2000} aria-describedby="mr-decisions-help" className="field" />
              </div>
            </fieldset>
          </li>
        ))}
      </ol>
      <div className="card p-5">
        <label htmlFor="mr-conclusion" className="label">{m.conclusion}</label>
        <textarea id="mr-conclusion" name="conclusion" rows={3} maxLength={3000} required aria-describedby="mr-conclusion-help" className="field" />
        <p id="mr-conclusion-help" className="pt-1.5 text-[13px] text-muted">{m.conclusionHelp}</p>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <p className="text-sm text-muted">{m.reviewSaveHelp}</p>
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.reviewSave}</button>
    </form>
  );
}
