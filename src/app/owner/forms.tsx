"use client";

import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { DEMO_LINK_DAYS } from "@/core/demo-requests";
import { fmt, type Messages } from "@/core/i18n";
import { saveProviderByOwner, addByOwner, createCompanyByOwner, lockOwner, makeDemoLink, openOwner, removeDemoRequest, resetTwoStepByOwner, eraseCompanyByOwner, doneModuleRequest, movePhotosByOwner, saveCompanyPlan, verifyStoredFiles, type VerifyState, passwordLinkByOwner, saveCompanyStatus, resolveAlarm, resolveAllAlarms, testAlarm, cancelOwnerTwoStep, confirmOwnerTwoStep, openOwnerCode, renewOwnerTwoStepCodes, startOwnerTwoStep, turnOffOwnerStep } from "./actions";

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

/** Byter en kunds läge (docs/kunder.md). */
export function CompanyStatusForm({ o, id, status, until, note }: { o: O; id: string; status: string; until: string; note: string }) {
  const [state, action, pending] = useActionState(saveCompanyStatus, {});
  const [picked, setPicked] = useState(status);
  const words = o as Record<string, string>;
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <input type="hidden" name="companyId" value={id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`status-${id}`} className="label">{o.statusTitle}</label>
          <select id={`status-${id}`} name="status" value={picked} onChange={(e) => setPicked(e.target.value)} className="field">
            {["TRIAL", "ACTIVE", "PAUSED", "CLOSED"].map((s) => <option key={s} value={s}>{words[`status_${s}`]}</option>)}
          </select>
        </div>
        {(picked === "TRIAL" || picked === "ACTIVE") && (
          <div>
            <label htmlFor={`until-${id}`} className="label">{o.statusUntil}</label>
            <input id={`until-${id}`} name="until" type="date" defaultValue={until} className="field" />
          </div>
        )}
      </div>
      <p className="max-w-[65ch] text-sm text-muted">{words[`statusHelp_${picked}`]}{(picked === "TRIAL" || picked === "ACTIVE") && ` ${o.statusUntilHelp}`}</p>
      <div>
        <label htmlFor={`note-${id}`} className="label">{o.statusNote}</label>
        <input id={`note-${id}`} name="note" type="text" maxLength={500} defaultValue={note} className="field" />
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.ok && <p role="status" className="font-semibold text-ok">{o.statusSaved}</p>}
      <div><button type="submit" disabled={pending} className="btn-secondary">{o.statusSave}</button></div>
    </form>
  );
}

/** Tar bort ett avslutat företag med alla uppgifter (docs/kunder.md). Namnet ska skrivas av. */
export function EraseCompanyForm({ o, id, back = false }: { o: O; id: string; back?: boolean }) {
  const [state, action, pending] = useActionState(eraseCompanyByOwner, {});
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <input type="hidden" name="companyId" value={id} />
      {back && <input type="hidden" name="back" value="1" />}
      <p className="max-w-[65ch] text-sm">{o.eraseLead}</p>
      <div className="max-w-sm">
        <label htmlFor={`erase-${id}`} className="label">{o.eraseConfirm}</label>
        <input id={`erase-${id}`} name="name" type="text" autoComplete="off" required className="field" />
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <div><button type="submit" disabled={pending} className="min-h-12 rounded-full border-2 border-danger px-5 font-semibold text-danger">{o.erase}</button></div>
    </form>
  );
}

type T2 = Messages["twoStep"];

/** Andra steget efter nyckeln (docs/sakerhet.md). */
export function OwnerCodeForm({ o, t, login }: { o: O; t: T2; login: Messages["login"] }) {
  const [state, action, pending] = useActionState(openOwnerCode, {});
  const [leaving, leave] = useTransition();
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="glass flex flex-col gap-4 rounded-[32px] p-6">
      <h1 className="h1">{o.title}</h1>
      <p className="text-muted">{t.ownerSelfCodeLead}</p>
      <div>
        <label htmlFor="owner-code" className="label">{login.code}</label>
        <input id="owner-code" name="code" type="text" autoComplete="one-time-code" autoFocus required maxLength={20} aria-describedby="owner-code-help" className="field id text-xl tracking-widest" />
        <p id="owner-code-help" className="pt-1.5 text-[13px] leading-[18px] text-muted">{login.codeHelp}</p>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{o.open}</button>
      <button type="button" disabled={leaving} onClick={() => leave(() => lockOwner())} className="btn-text justify-center">{login.codeCancel}</button>
    </form>
  );
}

function OwnerCodeField({ id, label }: { id: string; label: string }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} name="code" type="text" autoComplete="one-time-code" required maxLength={20} className="field id max-w-56 text-xl tracking-widest" />
    </div>
  );
}

/** Slå på, reservkoder och stäng av ägarsidans andra steg. En komponent, så att reservkoderna står kvar på skärmen. */
export function OwnerTwoStepPanel({ t, on, left, total, pending }: { t: T2; on: boolean; left: number; total: number; pending: { svg: string; key: string } | null }) {
  const [confirmed, confirm, confirming] = useActionState(confirmOwnerTwoStep, {});
  const [renewed, renew, renewing] = useActionState(renewOwnerTwoStepCodes, {});
  const [off, turnOff, turningOff] = useActionState(turnOffOwnerStep, {});
  const [busy, start] = useTransition();
  const [seen, setSeen] = useState<string[] | null>(null);
  const codes = [renewed.codes, confirmed.codes].find((c) => c && c !== seen) ?? null;

  if (codes) {
    return (
      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">{t.codesTitle}</h3>
        <p className="max-w-[65ch]">{t.codesLead}</p>
        <ul aria-label={t.codesTitle} className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-2xl bg-surface-2 p-4">
          {codes.map((c) => <li key={c} className="id text-lg">{c}</li>)}
        </ul>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => window.print()} className="btn-secondary">{t.print}</button>
          <button type="button" onClick={() => setSeen(codes)} className="btn-primary">{t.codesDone}</button>
        </div>
      </div>
    );
  }
  if (on) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-muted">{fmt(t.codesLeft, { n: left, total })}</p>
        <details className="rounded-2xl bg-surface-2 px-4">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {t.renewTitle}</summary>
          <form onSubmit={keepOnError(renew)} aria-busy={renewing} className="flex flex-col items-start gap-3 pb-4">
            <p className="text-muted">{t.renewHelp}</p>
            <OwnerCodeField id="owner-renew-code" label={t.currentCode} />
            {renewed.error && <p role="alert" className="font-semibold text-danger">{renewed.error}</p>}
            <button type="submit" disabled={renewing} className="btn-secondary">{t.renew}</button>
          </form>
        </details>
        <details className="rounded-2xl bg-surface-2 px-4">
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {t.offTitle}</summary>
          <form onSubmit={keepOnError(turnOff)} aria-busy={turningOff} className="flex flex-col items-start gap-3 pb-4">
            <p className="text-muted">{t.ownerSelfOffHelp}</p>
            <OwnerCodeField id="owner-off-code" label={t.currentCode} />
            {off.error && <p role="alert" className="font-semibold text-danger">{off.error}</p>}
            <button type="submit" disabled={turningOff} className="btn-secondary">{t.off}</button>
          </form>
        </details>
        <p className="max-w-[65ch] text-sm text-muted">{t.ownerSelfLost}</p>
      </div>
    );
  }
  if (pending) {
    return (
      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">{t.step1}</h3>
        <p className="text-muted">{t.appHelp}</p>
        {/* QR-koden är en SVG som paketet har ritat av adressen: inget i den kommer från en användare. */}
        <div role="img" aria-label={t.qrLabel} className="w-56 rounded-2xl bg-white p-2 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: pending.svg }} />
        <p className="text-sm text-muted">{t.step1Help}</p>
        <p data-testid="owner-two-step-key" className="id text-lg break-all">{pending.key}</p>
        <h3 className="font-semibold">{t.step2}</h3>
        <form onSubmit={keepOnError(confirm)} aria-busy={confirming} className="flex flex-col items-start gap-3">
          <OwnerCodeField id="owner-confirm-code" label={t.currentCode} />
          {confirmed.error && <p role="alert" className="font-semibold text-danger">{confirmed.error}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={confirming} className="btn-primary">{t.confirm}</button>
            <button type="button" disabled={busy} onClick={() => start(() => cancelOwnerTwoStep())} className="btn-text">{t.cancel}</button>
          </div>
        </form>
      </div>
    );
  }
  return <div><button type="button" disabled={busy} aria-busy={busy} onClick={() => start(() => startOwnerTwoStep())} className="btn-secondary">{t.start}</button></div>;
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

export type PlanModule = { key: string; name: string; hasExtended: boolean; on: boolean };

/**
 * Avtalet för en kund (src/core/plan.ts): allt ingår, eller de moduler som är ikryssade, och var nivån Utökad
 * ingår. Kunden slår sedan själv av och på bland dem.
 */
export function PlanForm({ o, id, all, included, extended, modules }: { o: O; id: string; all: boolean; included: string[]; extended: string[]; modules: PlanModule[] }) {
  const [state, action, pending] = useActionState(saveCompanyPlan, {});
  const [everything, setEverything] = useState(all);
  const [picked, setPicked] = useState(() => new Set(included));
  const [ext, setExt] = useState(() => new Set(extended));
  const flip = (set: Set<string>, key: string, on: boolean) => {
    const next = new Set(set);
    if (on) next.add(key);
    else next.delete(key);
    return next;
  };
  const box = "size-5 shrink-0 accent-[var(--color-brand)]";
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <input type="hidden" name="companyId" value={id} />
      <div>
        <label className="flex min-h-12 items-center gap-3 font-semibold">
          <input type="checkbox" name="all" value="1" checked={everything} onChange={(e) => setEverything(e.target.checked)} className={box} />
          {o.planAll}
        </label>
        <p className="text-sm text-muted">{o.planAllHelp}</p>
      </div>
      {!everything && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setPicked(new Set(modules.map((mod) => mod.key)))} className="btn-secondary">{o.planPickAll}</button>
          <button type="button" onClick={() => setPicked(new Set())} className="btn-secondary">{o.planPickNone}</button>
        </div>
      )}
      {!everything && (
        <ul className="flex flex-col divide-y divide-line">
          {modules.map((mod) => (
            <li key={mod.key} className="flex flex-col py-1">
              <label className="flex min-h-12 items-center gap-3">
                <input type="checkbox" name="module" value={mod.key} aria-label={mod.name} checked={picked.has(mod.key)} onChange={(e) => setPicked(flip(picked, mod.key, e.target.checked))} className={box} />
                <span className="min-w-0 flex-1">{mod.name}</span>
                {mod.on && <span className="text-[13px] text-muted">{o.planNow}</span>}
              </label>
              {mod.hasExtended && picked.has(mod.key) && (
                <label className="ml-8 flex min-h-12 items-center gap-3 text-sm">
                  <input type="checkbox" name="extended" value={mod.key} aria-label={`${o.planExtended}: ${mod.name}`} checked={ext.has(mod.key)} onChange={(e) => setExt(flip(ext, mod.key, e.target.checked))} className={box} />
                  {o.planExtended}
                </label>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="max-w-[65ch] text-sm text-muted">{o.planOff}</p>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{o.planSaved}</p>}
      <button type="submit" disabled={pending} className="btn-primary self-start">{o.planSave}</button>
    </form>
  );
}

/** Ägaren har tagit hand om en fråga om en modul. */
export function AskDoneButton({ id, label }: { id: string; label: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => doneModuleRequest(id))} className="btn-secondary">{label}</button>;
}

/** Filkontrollen: läser varje fil och jämför med kontrollsumman. Svaret står under knappen. */
export function VerifyFilesButton({ label, move = false }: { label: string; move?: boolean }) {
  const [result, setResult] = useState<VerifyState>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col items-start gap-2">
      <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(async () => setResult(await (move ? movePhotosByOwner() : verifyStoredFiles())))} className="btn-secondary">{label}</button>
      {result && <p role={result.bad ? "alert" : "status"} className={`font-semibold ${result.bad ? "text-danger" : "text-ok"}`}>{result.text}</p>}
    </div>
  );
}

export function TestAlarmButton({ a }: { a: A }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => testAlarm())} className="btn-secondary">{a.test}</button>;
}

export function OwnerPasswordForm({ t }: { t: Messages["twoStep"] }) {
  const [state, action, pending] = useActionState(passwordLinkByOwner, {});
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col items-start gap-3">
      <div className="w-full max-w-sm">
        <label htmlFor="password-email" className="label">{t.ownerEmail}</label>
        <input id="password-email" name="email" type="email" required className="field" />
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.link && (
        <div className="flex w-full flex-col gap-2 rounded-xl bg-info-bg p-3">
          <p className="text-sm font-semibold text-info">{fmt(t.ownerPasswordText, { name: state.name ?? "", email: state.email ?? "" })}</p>
          <input readOnly value={state.link} aria-label={t.ownerPasswordTitle} className="field id" onFocus={(e) => e.currentTarget.select()} />
        </div>
      )}
      <button type="submit" disabled={pending} className="btn-secondary">{t.ownerPasswordSubmit}</button>
    </form>
  );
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

/** Uppgifterna om leverantören (docs/kunder.md): namn, organisationsnummer och hur kunderna når supporten. */
export function ProviderForm({ o, provider }: { o: O; provider: { name: string; orgNo: string; email: string; phone: string; address: string; legalOn: boolean } }) {
  const [state, action, pending] = useActionState(saveProviderByOwner, {});
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="provider-name" className="label">{o.providerName}</label>
          <input id="provider-name" name="name" defaultValue={provider.name} maxLength={120} className="field" />
        </div>
        <div>
          <label htmlFor="provider-org" className="label">{o.providerOrgNo}</label>
          <input id="provider-org" name="orgNo" defaultValue={provider.orgNo} maxLength={40} className="field" />
        </div>
        <div>
          <label htmlFor="provider-email" className="label">{o.providerEmail}</label>
          <input id="provider-email" name="email" type="email" defaultValue={provider.email} maxLength={200} className="field" />
        </div>
        <div>
          <label htmlFor="provider-phone" className="label">{o.providerPhone}</label>
          <input id="provider-phone" name="phone" defaultValue={provider.phone} maxLength={40} className="field" />
        </div>
      </div>
      <div>
        <label htmlFor="provider-address" className="label">{o.providerAddress}</label>
        <input id="provider-address" name="address" defaultValue={provider.address} maxLength={300} className="field" />
      </div>
      <label className="flex min-h-12 items-center gap-3 font-semibold">
        <input type="checkbox" name="legalOn" defaultChecked={provider.legalOn} className="size-5 shrink-0 accent-[var(--color-brand)]" />
        {o.providerLegalOn}
      </label>
      <p className="-mt-2 max-w-[65ch] text-sm text-muted">{o.providerLegalHelp}</p>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.ok && <p role="status" className="font-semibold text-ok">{o.providerSaved}</p>}
      <div><button type="submit" disabled={pending} className="btn-secondary">{o.providerSave}</button></div>
    </form>
  );
}

/**
 * Knapparna vid en användare på kundens sida (docs/kunder.md): en länk för nytt lösenord, och att stänga av
 * tvåstegsinloggningen för den som har tappat mobilen. Samma åtgärder som förut, men vid rätt person.
 */
export function UserHelp({ t, email, name, twoStep, canLogIn }: { t: Messages["twoStep"]; email: string; name: string; twoStep: boolean; canLogIn: boolean }) {
  const [link, makeLink, linking] = useActionState(passwordLinkByOwner, {});
  const [reset, doReset, resetting] = useActionState(resetTwoStepByOwner, {});
  const confirmReset = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!window.confirm(fmt(t.ownerConfirmFor, { name }))) return;
    const data = new FormData(e.currentTarget);
    startTransition(() => doReset(data));
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {canLogIn && (
          <form onSubmit={keepOnError(makeLink)} aria-busy={linking}>
            <input type="hidden" name="email" value={email} />
            <button type="submit" disabled={linking} className="btn-secondary" aria-label={fmt(t.ownerPasswordFor, { name })}>{t.ownerPasswordSubmit}</button>
          </form>
        )}
        {twoStep && !reset.done && (
          <form onSubmit={confirmReset} aria-busy={resetting}>
            <input type="hidden" name="email" value={email} />
            <button type="submit" disabled={resetting} className="btn-secondary" aria-label={fmt(t.ownerSubmitFor, { name })}>{t.ownerSubmit}</button>
          </form>
        )}
      </div>
      {(link.error || reset.error) && <p role="alert" className="font-semibold text-danger">{link.error ?? reset.error}</p>}
      {reset.done && <p role="status" className="font-semibold text-ok">{reset.done}</p>}
      {link.link && (
        <div className="flex w-full flex-col gap-2 rounded-xl bg-info-bg p-3">
          <p className="text-sm font-semibold text-info">{fmt(t.ownerPasswordText, { name: link.name ?? "", email: link.email ?? "" })}</p>
          <input readOnly value={link.link} aria-label={t.ownerPasswordTitle} className="field id" onFocus={(e) => e.currentTarget.select()} />
        </div>
      )}
    </div>
  );
}
