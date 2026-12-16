"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { DEMO_LINK_DAYS } from "@/core/demo-requests";
import { fmt, type Messages } from "@/core/i18n";
import { addByOwner, createCompanyByOwner, lockOwner, makeDemoLink, openOwner, removeDemoRequest, resetTwoStepByOwner, resolveAlarm, resolveAllAlarms, testAlarm } from "./actions";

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

type A = Messages["alarms"];

export function ResolveAlarmButton({ a, id }: { a: A; id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => resolveAlarm(id))} className="btn-text text-sm">{a.resolve}</button>;
}

export function ResolveAllAlarmsButton({ a }: { a: A }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => resolveAllAlarms())} className="btn-secondary">{a.resolveAll}</button>;
}

export function TestAlarmButton({ a }: { a: A }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => testAlarm())} className="btn-secondary">{a.test}</button>;
}

export function ResetTwoStepForm({ t }: { t: Messages["twoStep"] }) {
  const [state, action, pending] = useActionState(resetTwoStepByOwner, {});
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col items-start gap-3">
      <div className="w-full max-w-sm">
        <label htmlFor="reset-email" className="label">{t.ownerEmail}</label>
        <input id="reset-email" name="email" type="email" required className="field" />
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && <p role="status" className="font-semibold text-ok">{state.done}</p>}
      <button type="submit" disabled={pending} className="btn-secondary">{t.ownerSubmit}</button>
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

/**
 * Nytt företag: namn, den ansvariga, paket och språk. Länken där den ansvariga väljer sitt lösenord visas
 * en gång, med ett färdigt e-brev.
 */
export function CompanyForm({ o, app, packs, languages, days }: { o: O; app: string; packs: { key: string; name: string; short: string }[]; languages: { sv: string; en: string }; days: number }) {
  const [state, action, pending] = useActionState(createCompanyByOwner, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.link) ref.current?.reset();
  }, [state.link]);
  const mail = state.link
    ? `mailto:${state.email ?? ""}?subject=${encodeURIComponent(fmt(o.inviteMailSubject, { app }))}&body=${encodeURIComponent(fmt(o.inviteMailBody, { name: state.name ?? "", company: state.company ?? "", app, days, link: state.link }))}`
    : "";
  return (
    <div className="flex flex-col gap-3 pb-4">
      <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
        <p className="text-sm text-muted">{o.newCompanyLead}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="co-company" className="label">{o.companyName}</label>
            <input id="co-company" name="company" required minLength={2} maxLength={120} className="field" />
          </div>
          <div>
            <label htmlFor="co-name" className="label">{o.adminName}</label>
            <input id="co-name" name="name" required minLength={2} maxLength={100} className="field" />
          </div>
          <div>
            <label htmlFor="co-email" className="label">{o.adminEmail}</label>
            <input id="co-email" name="email" type="email" required maxLength={200} className="field" />
          </div>
          <div>
            <label htmlFor="co-pack" className="label">{o.pack}</label>
            <select id="co-pack" name="pack" defaultValue={packs[0]?.key} className="field">
              {packs.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="co-language" className="label">{o.language}</label>
            <select id="co-language" name="language" defaultValue="sv" className="field">
              <option value="sv">{languages.sv}</option>
              <option value="en">{languages.en}</option>
            </select>
          </div>
        </div>
        <ul className="flex flex-col gap-1 text-[13px] leading-[18px] text-muted">
          {packs.map((p) => <li key={p.key}><b className="font-semibold">{p.name}:</b> {p.short}</li>)}
        </ul>
        {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
        <button type="submit" disabled={pending} className="btn-primary self-start">{o.createCompany}</button>
      </form>
      {state.link && (
        <div role="status" className="flex flex-col gap-2 rounded-xl bg-info-bg p-3">
          <p className="text-sm font-semibold text-info">{fmt(o.inviteText, { name: state.name ?? "", days })}</p>
          <input readOnly value={state.link} aria-label={fmt(o.inviteLabel, { company: state.company ?? "" })} className="field id" onFocus={(e) => e.currentTarget.select()} />
          <a href={mail} className="btn-secondary self-start">{o.mail}</a>
        </div>
      )}
    </div>
  );
}
