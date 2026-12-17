"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { DocMessages } from "@/modules/documents/messages";
import { KEEP_YEARS, keepLabel, monthsLabel, VALIDITY_MONTHS } from "@/modules/documents/rules";
import { approveDocVersion, proposeVersion, purgeDocuments, restoreDocument, returnVersion, saveDraft, saveKeepYears, saveReaders, submitVersion, withdrawDocument, withdrawVersion, type FormState } from "./actions";

/** Nivån Utökad (docs/dokument.md): formulären för fyra ögon på ett dokuments versioner. */
const START: FormState = { error: null };

function Message({ state, saved }: { state: FormState; saved?: string }) {
  if (state.error) return <p role="alert" className="font-semibold text-danger">{state.error}</p>;
  return state.done && saved ? <p role="status" className="font-semibold text-ok">{saved}</p> : null;
}

/** Ett utkast till en ny version, eller ändringar i utkastet: numret, giltighetstiden, varför och vad. */
export function DraftForm({ m, saved, id, mode, defaults, today }: { m: DocMessages; saved: string; id: string; mode: "new" | "edit"; defaults: { version: string; validMonths: number; reason: string; changes: string; validFrom: string }; today: string }) {
  const [state, action, pending] = useActionState((mode === "new" ? proposeVersion : saveDraft).bind(null, id), START);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) ref.current?.closest("details")?.removeAttribute("open");
  }, [state.done]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4 pt-3 pb-4">
      {mode === "new" && <p className="max-w-[75ch] text-sm text-muted">{m.proposeHelp}</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor={`draft-${mode}-version`} className="label">{m.version}</label>
          <input id={`draft-${mode}-version`} name="version" defaultValue={defaults.version} required maxLength={20} className="field" />
        </div>
        <div>
          <label htmlFor={`draft-${mode}-valid`} className="label">{m.validFor}</label>
          <select id={`draft-${mode}-valid`} name="validMonths" defaultValue={defaults.validMonths} className="field">
            {VALIDITY_MONTHS.map((n) => <option key={n} value={n}>{monthsLabel(n, m)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`draft-${mode}-from`} className="label">{m.validFrom}</label>
          <input id={`draft-${mode}-from`} name="validFrom" type="date" defaultValue={defaults.validFrom} min={today} required className="field" aria-describedby={`draft-${mode}-from-help`} />
        </div>
      </div>
      <p id={`draft-${mode}-from-help`} className="-mt-2 max-w-[75ch] text-[13px] text-muted">{m.validFromHelp}</p>
      <div>
        <label htmlFor={`draft-${mode}-reason`} className="label">{m.reason}</label>
        <textarea id={`draft-${mode}-reason`} name="reason" defaultValue={defaults.reason} required minLength={3} maxLength={1000} rows={2} className="field" />
      </div>
      <div>
        <label htmlFor={`draft-${mode}-changes`} className="label">{m.changes}</label>
        <textarea id={`draft-${mode}-changes`} name="changes" defaultValue={defaults.changes} maxLength={2000} rows={3} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.changesHelp}</p>
      </div>
      <Message state={state} saved={mode === "edit" ? saved : undefined} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{mode === "new" ? m.proposeSave : m.draftSave}</button>
    </form>
  );
}

/** Underskriften: den som skrev lämnar till granskning, eller en annan ansvarig godkänner. Lösenordet är underskriften. */
export function SignForm({ m, id, mode, demo }: { m: DocMessages; id: string; mode: "submit" | "approve"; demo: boolean }) {
  const [state, action, pending] = useActionState((mode === "submit" ? submitVersion : approveDocVersion).bind(null, id), START);
  return (
    <form key={state.done} onSubmit={keepOnError(action)} aria-busy={pending} className="flex max-w-xl flex-col gap-3">
      <h3 className="font-semibold">{mode === "submit" ? m.submitTitle : m.approveTitle}</h3>
      <p className="text-sm text-muted">{mode === "submit" ? m.submitHelp : m.approveHelp}</p>
      <div>
        <label htmlFor={`sign-${mode}`} className="label">{m.password}</label>
        <input id={`sign-${mode}`} name="password" type="password" autoComplete="current-password" required maxLength={200} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{demo ? m.passwordDemo : m.passwordHelp}</p>
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{mode === "submit" ? m.submit : m.approve}</button>
    </form>
  );
}

/** Granskaren skickar tillbaka utkastet, med en rad om vad som behöver ändras. */
export function ReturnForm({ m, id }: { m: DocMessages; id: string }) {
  const [state, action, pending] = useActionState(returnVersion.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex max-w-xl flex-col gap-3 pt-3 pb-4">
      <div>
        <label htmlFor="return-note" className="label">{m.returnNote}</label>
        <textarea id="return-note" name="note" required minLength={3} maxLength={1000} rows={2} className="field" />
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.returnSend}</button>
    </form>
  );
}

/** Tar bort en version som väntar. */
export function WithdrawButton({ m, id, scheduled = false }: { m: DocMessages; id: string; scheduled?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-busy={pending} className="btn-text text-sm text-danger" onClick={() => { if (window.confirm(m.withdrawConfirm)) start(() => withdrawVersion(id)); }}>
      {scheduled ? m.withdrawScheduled : m.withdraw}
    </button>
  );
}

/** Vem som ska läsa och kvittera dokumentet: alla som arbetar här, eller utvalda personer. */
export function ReadersForm({ m, save, saved, id, people, chosen }: { m: DocMessages; save: string; saved: string; id: string; people: { id: string; name: string }[]; chosen: string[] }) {
  const [state, action, pending] = useActionState(saveReaders.bind(null, id), START);
  const [some, setSome] = useState(chosen.length > 0);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <div role="radiogroup" aria-label={m.readersTitle} className="flex flex-col">
        <label className="flex min-h-12 items-center gap-3"><input type="radio" name="who" value="all" checked={!some} onChange={() => setSome(false)} className="size-5 accent-[var(--color-brand)]" />{m.readersAll}</label>
        <label className="flex min-h-12 items-center gap-3"><input type="radio" name="who" value="some" checked={some} onChange={() => setSome(true)} className="size-5 accent-[var(--color-brand)]" />{m.readersSome}</label>
      </div>
      {some && (
        <fieldset className="grid gap-x-6 sm:grid-cols-2">
          <legend className="label">{m.readersPeople}</legend>
          {people.map((p) => (
            <label key={p.id} className="flex min-h-12 items-center gap-3"><input type="checkbox" name="reader" value={p.id} defaultChecked={chosen.includes(p.id)} className="size-5 accent-[var(--color-brand)]" />{p.name}</label>
          ))}
        </fieldset>
      )}
      <Message state={state} saved={saved} />
      <button type="submit" disabled={pending} className="btn-secondary self-start">{save}</button>
    </form>
  );
}

/** Drar in dokumentet: en orsak, och lösenordet som underskrift. */
export function WithdrawDocForm({ m, id, demo }: { m: DocMessages; id: string; demo: boolean }) {
  const [state, action, pending] = useActionState(withdrawDocument.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex max-w-xl flex-col gap-3 pt-3 pb-4">
      <p className="text-sm text-muted">{m.withdrawHelp}</p>
      <div>
        <label htmlFor="withdraw-reason" className="label">{m.withdrawReason}</label>
        <textarea id="withdraw-reason" name="reason" required minLength={3} maxLength={1000} rows={2} className="field" />
      </div>
      <div>
        <label htmlFor="withdraw-password" className="label">{m.password}</label>
        <input id="withdraw-password" name="password" type="password" autoComplete="current-password" required maxLength={200} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{demo ? m.passwordDemo : m.passwordHelp}</p>
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.withdrawButton}</button>
    </form>
  );
}

/** Tar tillbaka ett indraget dokument, efter en fråga. */
export function RestoreButton({ m, id }: { m: DocMessages; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-busy={pending} className="btn-secondary self-start" onClick={() => { if (window.confirm(m.restoreConfirm)) start(() => restoreDocument(id)); }}>
      {m.restore}
    </button>
  );
}

/** Hur länge ersatta versioner och indragna dokument sparas. */
export function KeepForm({ m, save, saved, years }: { m: DocMessages; save: string; saved: string; years: number }) {
  const [state, action, pending] = useActionState(saveKeepYears, START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-wrap items-end gap-3">
      <div className="min-w-48">
        <label htmlFor="keep-years" className="label">{m.keepLabel}</label>
        <select id="keep-years" name="keepYears" defaultValue={years} className="field">
          {KEEP_YEARS.map((n) => <option key={n} value={n}>{keepLabel(n, m)}</option>)}
        </select>
      </div>
      <button type="submit" disabled={pending} className="btn-secondary">{save}</button>
      <Message state={state} saved={saved} />
    </form>
  );
}

/** Rensar det som har passerat sin tid, efter en fråga. */
export function PurgeButton({ m }: { m: DocMessages }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-busy={pending} className="btn-secondary self-start" onClick={() => { if (window.confirm(m.purgeConfirm)) start(() => purgeDocuments()); }}>
      {m.purgeButton}
    </button>
  );
}
