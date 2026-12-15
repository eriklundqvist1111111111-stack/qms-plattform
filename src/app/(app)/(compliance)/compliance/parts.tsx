"use client";

import { useActionState, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { ComplianceMessages } from "@/modules/compliance/messages";
import { JUDGEMENTS, statusLabel } from "@/modules/compliance/rules";
import { clearJudgement, judge, planRequirement, type FormState } from "./actions";

const START: FormState = { error: null };
type M = ComplianceMessages;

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
