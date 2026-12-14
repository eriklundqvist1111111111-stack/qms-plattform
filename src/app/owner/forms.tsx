"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { DEMO_LINK_DAYS } from "@/core/demo-requests";
import { fmt, type Messages } from "@/core/i18n";
import { addByOwner, lockOwner, makeDemoLink, openOwner, removeDemoRequest } from "./actions";

type O = Messages["owner"];

export function KeyForm({ o }: { o: O }) {
  const [state, action, pending] = useActionState(openOwner, {});
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="glass flex flex-col gap-4 rounded-[32px] p-6">
      <h1 className="h1">{o.title}</h1>
      <div>
        <label htmlFor="owner-key" className="label">{o.keyLabel}</label>
        <input id="owner-key" name="key" type="password" autoComplete="off" required className="field" />
        <p className="pt-1.5 text-[13px] leading-[18px] text-muted">{o.keyHelp}</p>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{o.open}</button>
    </form>
  );
}

export function LockButton({ o }: { o: O }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} onClick={() => start(() => lockOwner())} className="btn-secondary">{o.lock}</button>;
}

/** Knapparna på en anmälan: skapa länken (som visas en gång, med ett färdigt e-brev) och ta bort. */
export function RequestActions({ o, remove, id, hasLink }: { o: O; remove: string; id: string; hasLink: boolean }) {
  const [state, action, pending] = useActionState(makeDemoLink.bind(null, id), {});
  const [removing, start] = useTransition();
  const mail = state.link
    ? `mailto:${state.email ?? ""}?subject=${encodeURIComponent(o.mailSubject)}&body=${encodeURIComponent(fmt(o.mailBody, { name: state.name ?? "", days: DEMO_LINK_DAYS, link: state.link }))}`
    : "";
  return (
    <div className="flex basis-full flex-col gap-2">
      <form action={action} aria-busy={pending || removing} className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <button type="submit" disabled={pending} className={hasLink ? "btn-secondary" : "btn-primary"}>{hasLink ? o.newLink : o.createLink}</button>
        <button type="button" disabled={removing} title={o.removeHelp} onClick={() => start(() => removeDemoRequest(id))} className="min-h-12 text-sm font-semibold text-danger underline">{remove}</button>
      </form>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.link && (
        <div className="flex flex-col gap-2 rounded-xl bg-info-bg p-3">
          <p className="text-sm font-semibold text-info">{fmt(o.linkText, { name: state.name ?? "", days: DEMO_LINK_DAYS })}</p>
          <input readOnly value={state.link} aria-label={o.linkLabel} className="field id" onFocus={(e) => e.currentTarget.select()} />
          <a href={mail} className="btn-secondary self-start">{o.mail}</a>
        </div>
      )}
    </div>
  );
}

export function AddForm({ o, s, add }: { o: O; s: Messages["start"]; add: string }) {
  const [state, action, pending] = useActionState(addByOwner, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state.ok]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <p className="text-sm text-muted">{o.addLead}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="add-name" className="label">{s.demoName}</label>
          <input id="add-name" name="name" required minLength={2} maxLength={100} className="field" />
        </div>
        <div>
          <label htmlFor="add-company" className="label">{s.demoCompany}</label>
          <input id="add-company" name="company" required maxLength={100} className="field" />
        </div>
        <div>
          <label htmlFor="add-email" className="label">{s.demoEmail}</label>
          <input id="add-email" name="email" type="email" required maxLength={200} className="field" />
        </div>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{add}</button>
    </form>
  );
}
