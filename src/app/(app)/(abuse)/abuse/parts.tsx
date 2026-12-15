"use client";

import { useActionState, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { NameGuard } from "@/components/name-guard";
import type { AbuseMessages } from "@/modules/abuse/messages";
import type { PrivacyWords } from "@/packs/privacy-for";
import { adopt, deleteCase, escalate, followUp, handle, investigate, principal, reopen, savePart, type FormState } from "./actions";

const START: FormState = { error: null };
type M = AbuseMessages;
type Privacy = PrivacyWords | null;

/** Ett textfält med spärren mot barns namn (paketets regler om personuppgifter). */
function GuardedText({ id, name, label, help, rows = 4, max = 4000, initial = "", privacy }: { id: string; name: string; label: string; help?: string; rows?: number; max?: number; initial?: string; privacy: Privacy }) {
  const [text, setText] = useState(initial);
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <textarea id={id} name={name} value={text} onChange={(e) => setText(e.target.value)} rows={rows} maxLength={max} className="field leading-relaxed" />
      {(help || privacy?.note) && <p className="pt-1.5 text-[13px] text-muted">{[help, privacy?.note].filter(Boolean).join(" ")}</p>}
      {privacy?.names && <NameGuard text={text} onReplace={setText} words={privacy.names} />}
    </div>
  );
}

function Feedback({ state, pending, m }: { state: FormState; pending: boolean; m: M }) {
  if (state.error) return <p role="alert" className="font-semibold text-danger">{state.error}</p>;
  return state.done && !pending ? <p role="status" className="font-semibold text-ok">{m.saved}</p> : null;
}

/** Den ansvariga bedömer att händelsen är allvarlig eller upprepad: den ska då anmälas och utredas. */
export function EscalateButton({ m, id }: { m: M; id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => escalate(id))} className="btn-secondary self-start">{m.escalate}</button>;
}

export function HandleForm({ m, id, privacy }: { m: M; id: string; privacy: Privacy }) {
  const [state, action, pending] = useActionState(handle.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <GuardedText id="case-handled" name="handled" label={m.handled} max={2000} privacy={privacy} />
      <Feedback state={state} pending={pending} m={m} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{pending ? m.saving : m.handleSave}</button>
    </form>
  );
}

export function PrincipalForm({ m, id, today }: { m: M; id: string; today: string }) {
  const [state, action, pending] = useActionState(principal.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <div className="sm:max-w-xs">
        <label htmlFor="case-principal-day" className="label">{m.principalDay}</label>
        <input id="case-principal-day" name="day" type="date" defaultValue={today} max={today} className="field" />
      </div>
      <Feedback state={state} pending={pending} m={m} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{pending ? m.saving : m.principalSave}</button>
    </form>
  );
}

export function InvestigateForm({ m, id, privacy, saved }: { m: M; id: string; privacy: Privacy; saved: { investigation: string; found: string; measures: string } }) {
  const [state, action, pending] = useActionState(investigate.bind(null, id), START);
  const [found, setFound] = useState(saved.found);
  const pick = "flex min-h-12 cursor-pointer items-center justify-center rounded-2xl border px-4 text-[15px] font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand";
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4">
      <GuardedText id="case-investigation" name="investigation" label={m.investigation} rows={5} initial={saved.investigation} privacy={privacy} />
      <fieldset>
        <legend className="label">{m.found}</legend>
        <div className="grid max-w-xs grid-cols-2 gap-2">
          {(["yes", "no"] as const).map((v) => (
            <label key={v} className={`${pick} ${found === v ? "border-transparent bg-brand-soft text-brand-deep" : "border-control bg-card text-ink"}`}>
              <input type="radio" name="found" value={v} checked={found === v} onChange={() => setFound(v)} className="sr-only" />
              {v === "yes" ? m.foundYes : m.foundNo}
            </label>
          ))}
        </div>
      </fieldset>
      <GuardedText id="case-measures" name="measures" label={m.measures} help={m.measuresHelp} initial={saved.measures} privacy={privacy} />
      <GuardedText id="case-actions" name="actions" label={m.actions} help={m.actionsHelp} rows={3} max={2000} privacy={privacy ? { ...privacy, note: "" } : null} />
      <Feedback state={state} pending={pending} m={m} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{pending ? m.saving : m.investigateSave}</button>
    </form>
  );
}

export function FollowUpForm({ m, id, privacy }: { m: M; id: string; privacy: Privacy }) {
  const [state, action, pending] = useActionState(followUp.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <GuardedText id="case-followup" name="followUp" label={m.followUp} privacy={privacy} />
      <Feedback state={state} pending={pending} m={m} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{pending ? m.saving : m.followSave}</button>
    </form>
  );
}

/** Tar bort ett ärende som lagts in fel, efter en fråga. */
export function RemoveCase({ m, id }: { m: M; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button" disabled={pending}
      onClick={() => {
        if (window.confirm(m.confirmRemove)) start(() => deleteCase(id));
      }}
      className="btn-secondary self-start"
    >
      {m.remove}
    </button>
  );
}

/** En del av planen: texten, och om delen är klar. */
export function PartForm({ m, partKey, text, done, privacy }: { m: M; partKey: string; text: string; done: boolean; privacy: Privacy }) {
  const [state, action, pending] = useActionState(savePart, START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <input type="hidden" name="key" value={partKey} />
      <GuardedText id={`part-${partKey}`} name="text" label={m.partText} rows={7} max={6000} initial={text} privacy={privacy ? { ...privacy, note: "" } : null} />
      <label className="flex min-h-12 cursor-pointer items-center gap-3">
        <input type="checkbox" name="done" value="1" defaultChecked={done} className="size-5 shrink-0 accent-brand" />
        <span>{m.partDone}</span>
      </label>
      <Feedback state={state} pending={pending} m={m} />
      <button type="submit" disabled={pending} className="btn-secondary self-start">{pending ? m.saving : m.save}</button>
    </form>
  );
}

export function AdoptForm({ m }: { m: M }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <p>{m.adoptHelp}</p>
      <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(async () => setError(await adopt()))} className="btn-primary self-start">{m.adopt}</button>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
    </div>
  );
}

export function ReopenButton({ m }: { m: M }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted">{m.reopenHelp}</p>
      <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => reopen())} className="btn-secondary self-start">{m.reopen}</button>
    </div>
  );
}
