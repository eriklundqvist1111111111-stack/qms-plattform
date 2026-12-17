"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { fmt, type Messages } from "@/core/i18n";
import type { Role } from "@/core/roles";
import { changePassword, inviteUser, passwordLink, reinviteUser, resetTwoStep, saveCompany, saveNotify, saveWarnDays, setRequireTwoStep, setUserActive, type InviteState } from "./actions";

type S = Messages["settings"];

function LinkBox({ state, s }: { state: InviteState; s: S }) {
  if (state.error) return <p role="alert" className="font-semibold text-danger">{state.error}</p>;
  if (state.added) return <p role="status" className="rounded-xl bg-ok-bg p-3 text-sm font-semibold text-ok">{fmt(s.addedExisting, { name: state.added })}</p>;
  if (!state.link) return null;
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-info-bg p-3">
      <p className="text-sm font-semibold text-info">{fmt(state.password ? s.passwordLinkText : s.inviteLinkText, { name: state.name ?? "" })}</p>
      <input readOnly value={state.link} aria-label={state.password ? s.passwordLinkLabel : s.inviteLinkLabel} className="field id" onFocus={(e) => e.currentTarget.select()} />
    </div>
  );
}

export function InviteForm({ s, roles }: { s: S; roles: { value: Role; label: string }[] }) {
  const [state, action, pending] = useActionState(inviteUser, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.link || state.added) ref.current?.reset();
  }, [state.link, state.added]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pt-3">
      <div>
        <label htmlFor="inv-name" className="label">{s.name}</label>
        <input id="inv-name" name="name" required maxLength={100} className="field" />
      </div>
      <div>
        <label htmlFor="inv-email" className="label">{s.email}</label>
        <input id="inv-email" name="email" type="email" required maxLength={200} className="field" />
      </div>
      <div>
        <label htmlFor="inv-role" className="label">{s.role}</label>
        <select id="inv-role" name="role" defaultValue="STAFF" className="field">
          {roles.map((r) => (
            <option key={r.value} value={r.value}>{r.label}</option>
          ))}
        </select>
      </div>
      <LinkBox state={state} s={s} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{s.createInvite}</button>
    </form>
  );
}

export function ReinviteButton({ userId, s }: { userId: string; s: S }) {
  const [state, action, pending] = useActionState(reinviteUser.bind(null, userId), {});
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-2">
      <button type="submit" disabled={pending} className="btn-text self-start text-sm">{s.newLink}</button>
      <LinkBox state={state} s={s} />
    </form>
  );
}

export function ActiveToggle({ userId, active, s }: { userId: string; active: boolean; s: S }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => setUserActive(userId, !active))} className="btn-text text-sm">
      {active ? s.deactivate : s.activate}
    </button>
  );
}

export function ChangePasswordForm({ s, labels }: { s: S; labels: { password: string; again: string } }) {
  const [state, action, pending] = useActionState(changePassword, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state.ok]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <div className="max-w-sm">
        <label htmlFor="pw-current" className="label">{s.passwordCurrent}</label>
        <input id="pw-current" name="current" type="password" autoComplete="current-password" required className="field" />
      </div>
      <div className="max-w-sm">
        <label htmlFor="pw-new" className="label">{labels.password}</label>
        <input id="pw-new" name="password" type="password" autoComplete="new-password" required className="field" />
      </div>
      <div className="max-w-sm">
        <label htmlFor="pw-again" className="label">{labels.again}</label>
        <input id="pw-again" name="again" type="password" autoComplete="new-password" required className="field" />
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.ok && <p role="status" className="font-semibold text-ok">{s.passwordChanged}</p>}
      <div><button type="submit" disabled={pending} className="btn-secondary">{s.passwordSave}</button></div>
    </form>
  );
}

export function PasswordLinkButton({ userId, s }: { userId: string; s: S }) {
  const [state, action, pending] = useActionState(passwordLink.bind(null, userId), {});
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-2">
      <button type="submit" disabled={pending} className="btn-text self-start text-sm">{s.passwordLink}</button>
      <LinkBox state={state} s={s} />
    </form>
  );
}

export function ResetTwoStepButton({ userId, name, t }: { userId: string; name: string; t: Messages["twoStep"] }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-busy={pending} onClick={() => { if (window.confirm(fmt(t.resetConfirm, { name }))) start(() => resetTwoStep(userId)); }} className="btn-text text-sm">
      {t.reset}
    </button>
  );
}

export function RequireTwoStepSwitch({ on, allowed, t }: { on: boolean; allowed: boolean; t: Messages["twoStep"] }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending || (!on && !allowed)} aria-busy={pending} onClick={() => start(() => setRequireTwoStep(!on))} className="btn-secondary mt-auto">
      {on ? t.requireTurnOff : t.requireTurnOn}
    </button>
  );
}

export function CompanyForm({ s, save, name, unitName, language }: { s: S; save: string; name: string; unitName: string; language: "SV" | "EN" }) {
  const [state, action, pending] = useActionState(saveCompany, {});
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="co-name" className="label">{s.companyName}</label>
          <input id="co-name" name="name" defaultValue={name} required maxLength={100} className="field" />
        </div>
        <div>
          <label htmlFor="co-unit" className="label">{s.unitName}</label>
          <input id="co-unit" name="unitName" defaultValue={unitName} required maxLength={100} className="field" />
        </div>
      </div>
      <div className="sm:max-w-xs">
        <label htmlFor="co-lang" className="label">{s.language}</label>
        <select id="co-lang" name="language" defaultValue={language} className="field">
          <option value="SV">{s.langSv}</option>
          <option value="EN">{s.langEn}</option>
        </select>
        <p className="pt-1.5 text-[13px] leading-[18px] text-muted">{s.languageHelp}</p>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.ok && !pending && <p role="status" className="font-semibold text-ok">{s.saved}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{save}</button>
    </form>
  );
}

export function WarnDaysForm({ s, warnDays }: { s: S; warnDays: number }) {
  const [state, action, pending] = useActionState(saveWarnDays, {});
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-2">
      <label htmlFor="warn-days" className="label mb-0">{s.warnDays}</label>
      <div className="flex flex-wrap gap-2">
        <input id="warn-days" name="warnDays" type="number" min={1} max={365} defaultValue={warnDays} required className="field w-28" />
        <button type="submit" disabled={pending} className="btn-secondary">{s.saveWarn}</button>
      </div>
      <p className="max-w-[62ch] text-[13px] leading-[18px] text-muted">{s.warnDaysHelp}</p>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.ok && !pending && <p role="status" className="font-semibold text-ok">{s.saved}</p>}
    </form>
  );
}

/** Vad den inloggade vill ha via e-post. Mejlet när något kommer in via en QR-kod går bara till ansvariga och skyddsombud. */
export function NotifyForm({ s, prefs, showReports }: { s: S; prefs: { notifyReminders: boolean; notifyWeekly: boolean; notifyReports: boolean }; showReports: boolean }) {
  const [state, action, pending] = useActionState(saveNotify, {});
  const rows: [keyof typeof prefs, string][] = [["notifyReminders", s.notifyReminders], ["notifyWeekly", s.notifyWeekly], ...(showReports ? ([["notifyReports", s.notifyReports]] as [keyof typeof prefs, string][]) : [])];
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-1">
      {/* Den som inte ser valet behåller det som det är. */}
      {!showReports && prefs.notifyReports && <input type="hidden" name="notifyReports" value="1" />}
      {rows.map(([name, label]) => (
        <label key={name} className="flex min-h-12 items-center gap-3">
          <input type="checkbox" name={name} value="1" defaultChecked={prefs[name]} className="size-5 shrink-0 accent-[var(--color-brand)]" />
          {label}
        </label>
      ))}
      {state.ok && !pending && <p role="status" className="font-semibold text-ok">{s.saved}</p>}
      <button type="submit" disabled={pending} className="btn-secondary mt-2 self-start">{s.saveNotify}</button>
    </form>
  );
}
