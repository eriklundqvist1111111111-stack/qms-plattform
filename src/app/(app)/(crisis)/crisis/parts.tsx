"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { fmt } from "@/core/i18n";
import type { CrisisMessages } from "@/modules/crisis/messages";
import { adopt, deleteContact, newContact, resetSteps, saveSteps, type FormState } from "./actions";

const START: FormState = { error: null };
type M = CrisisMessages;

/**
 * Sparar krisplanen i mobilen så att den går att öppna utan täckning (public/crisis-sw.js, som bara gäller
 * /crisis). Den senaste versionen sparas varje gång sidan öppnas med täckning. Visar när det är gjort.
 */
export function OfflineCopy({ m }: { m: M }) {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/crisis-sw.js", { scope: "/crisis" })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        reg.active?.postMessage("save");
        setSaved(true);
      })
      .catch(() => null);
  }, []);
  return saved ? <p role="note" className="no-print text-sm font-semibold text-ok">{m.offlineSaved}</p> : null;
}

/** Fastställer krisplanen. Felet (inget eget nummer) visas under knappen. */
export function AdoptButton({ m, again }: { m: M; again: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(async () => setError(await adopt()))} className={`${again ? "btn-secondary" : "btn-primary"} self-start`}>
        {again ? m.adoptAgain : m.adopt}
      </button>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
    </div>
  );
}

/** Ett nytt nummer i telefonlistan, med förslag på vilka som brukar stå där. */
export function ContactForm({ m, suggestions }: { m: M; suggestions: string[] }) {
  const [state, action, pending] = useActionState(newContact, START);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) ref.current?.reset();
  }, [state.done]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} noValidate className="flex flex-col gap-3">
      <div>
        <label htmlFor="contact-label" className="label">{m.contactLabel}</label>
        <input id="contact-label" name="label" maxLength={100} list="contact-suggestions" autoComplete="off" className="field" aria-describedby="contact-label-help" />
        <datalist id="contact-suggestions">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
        <p id="contact-label-help" className="pt-1.5 text-[13px] text-muted">{m.contactLabelHelp}</p>
      </div>
      <div>
        <label htmlFor="contact-phone" className="label">{m.contactPhone}</label>
        <input id="contact-phone" name="phone" type="tel" inputMode="tel" maxLength={30} autoComplete="off" className="field" />
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{pending ? m.saving : m.contactAdd}</button>
    </form>
  );
}

export function RemoveContact({ m, id, label }: { m: M; id: string; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button" disabled={pending}
      onClick={() => {
        if (window.confirm(fmt(m.contactConfirm, { label }))) start(() => deleteContact(id));
      }}
      className="flex min-h-12 shrink-0 items-center text-sm font-semibold whitespace-nowrap text-danger underline"
    >
      {fmt(m.contactRemove, { label })}
    </button>
  );
}

/** Stegen i en rutin, ett per rad. Med egna steg går det att gå tillbaka till förslaget. */
export function RoutineForm({ m, routine, steps, own }: { m: M; routine: string; steps: string[]; own: boolean }) {
  const [state, action, pending] = useActionState(saveSteps.bind(null, routine), START);
  const [text, setText] = useState(steps.join("\n"));
  const [resetting, start] = useTransition();
  // Efter Tillbaka till förslaget kommer förslagets steg från servern.
  useEffect(() => setText(steps.join("\n")), [steps]);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending || resetting} className="flex flex-col gap-3 pb-4">
      <div>
        <label htmlFor={`steps-${routine}`} className="label">{m.stepsLabel}</label>
        <textarea id={`steps-${routine}`} name="steps" value={text} onChange={(e) => setText(e.target.value)} rows={10} maxLength={6000} className="field leading-relaxed" />
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="submit" disabled={pending} className="btn-secondary">{pending ? m.saving : m.stepsSave}</button>
        {own && (
          <button
            type="button" disabled={resetting}
            onClick={() => {
              if (window.confirm(m.stepsConfirm)) start(() => resetSteps(routine));
            }}
            className="flex min-h-12 items-center text-sm font-semibold text-brand-text underline"
          >
            {m.stepsReset}
          </button>
        )}
      </div>
    </form>
  );
}
