"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { fmt, type Messages } from "@/core/i18n";
import { cancelTwoStep, confirmTwoStep, forgetTwoStepDevices, renewTwoStepCodes, startTwoStep, turnOffTwoStep, type TwoStepState } from "./actions";

type T = Messages["twoStep"];

function CodeField({ id, label }: { id: string; label: string }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} name="code" type="text" inputMode="text" autoComplete="one-time-code" required maxLength={20} className="field id max-w-56 text-xl tracking-widest" />
    </div>
  );
}

function Codes({ t, codes, next, onDone }: { t: T; codes: string[]; next: string; onDone: () => void }) {
  return (
    <section aria-labelledby="codes-title" className="card flex flex-col gap-4 p-6">
      <h2 id="codes-title" className="h2">{t.codesTitle}</h2>
      <p className="max-w-[65ch]">{t.codesLead}</p>
      <ul aria-label={t.codesTitle} className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-2xl bg-surface-2 p-4">
        {codes.map((c) => <li key={c} className="id text-lg">{c}</li>)}
      </ul>
      <div className="no-print flex flex-wrap gap-3">
        <button type="button" onClick={() => window.print()} className="btn-secondary">{t.print}</button>
        {next === "/two-step" ? <button type="button" onClick={onDone} className="btn-primary">{t.codesDone}</button> : <Link href={next} className="btn-primary">{t.codesDone}</Link>}
      </div>
    </section>
  );
}

/**
 * Allt på sidan för tvåstegsinloggning i en komponent, så att reservkoderna som kommer tillbaka från en
 * åtgärd står kvar på skärmen fast sidan har lästs om.
 */
export function TwoStepPanel({ t, on, left, total, devices, pending, must, company, next }: {
  t: T; on: boolean; left: number; total: number; devices: number;
  /** QR-koden och nyckeln när personen håller på att slå på. */
  pending: { svg: string; key: string } | null;
  must: boolean; company: string;
  /** Vart knappen under reservkoderna leder. */
  next: string;
}) {
  const [confirmed, confirm, confirming] = useActionState(confirmTwoStep, {});
  const [renewed, renew, renewing] = useActionState(renewTwoStepCodes, {});
  const [off, turnOff, turningOff] = useActionState(turnOffTwoStep, {});
  const [busy, start] = useTransition();
  // Koder som personen har sagt att hen har sparat visas inte igen.
  const [seen, setSeen] = useState<string[] | null>(null);
  const codes = [renewed.codes, confirmed.codes].find((c) => c && c !== seen) ?? null;

  if (codes) return <Codes t={t} codes={codes} next={next} onDone={() => setSeen(codes)} />;

  if (on) {
    return (
      <>
        <section aria-labelledby="renew-title" className="card flex flex-col gap-3 p-6">
          <h2 id="renew-title" className="h2">{t.renewTitle}</h2>
          <p className="text-muted">{fmt(t.codesLeft, { n: left, total })} {t.renewHelp}</p>
          {left <= 3 && <p className="font-semibold text-warn">{t.fewCodes}</p>}
          <form onSubmit={keepOnError(renew)} aria-busy={renewing} className="flex flex-col items-start gap-3">
            <CodeField id="renew-code" label={t.currentCode} />
            {renewed.error && <p role="alert" className="font-semibold text-danger">{renewed.error}</p>}
            <button type="submit" disabled={renewing} className="btn-secondary">{t.renew}</button>
          </form>
        </section>
        <section aria-labelledby="devices-title" className="card flex flex-col items-start gap-3 p-6">
          <h2 id="devices-title" className="h2">{t.devicesTitle}</h2>
          <p className="text-muted">{fmt(t.devices, { n: devices })}</p>
          {devices > 0 && <button type="button" disabled={busy} onClick={() => start(() => forgetTwoStepDevices())} className="btn-secondary">{t.forget}</button>}
        </section>
        <section aria-labelledby="off-title" className="card flex flex-col gap-3 p-6">
          <h2 id="off-title" className="h2">{t.offTitle}</h2>
          <p className="max-w-[65ch] text-muted">{must ? fmt(t.offHelpMust, { company }) : t.offHelp}</p>
          <form onSubmit={keepOnError(turnOff)} aria-busy={turningOff} className="flex flex-col items-start gap-3">
            <CodeField id="off-code" label={t.currentCode} />
            {off.error && <p role="alert" className="font-semibold text-danger">{off.error}</p>}
            <button type="submit" disabled={turningOff} className="btn-secondary">{t.off}</button>
          </form>
        </section>
      </>
    );
  }

  if (pending) {
    return (
      <section aria-labelledby="setup-title" className="card flex flex-col gap-4 p-6">
        <h2 id="setup-title" className="h2">{t.step1}</h2>
        <p className="text-muted">{t.appHelp}</p>
        {/* QR-koden är en SVG som paketet har ritat av adressen: inget i den kommer från en användare. */}
        <div role="img" aria-label={t.qrLabel} className="w-56 rounded-2xl bg-white p-2 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: pending.svg }} />
        <p className="text-sm text-muted">{t.step1Help}</p>
        <p data-testid="two-step-key" className="id text-lg break-all">{pending.key}</p>
        <h2 className="h2">{t.step2}</h2>
        <form onSubmit={keepOnError(confirm)} aria-busy={confirming} className="flex flex-col items-start gap-3">
          <CodeField id="confirm-code" label={t.currentCode} />
          {confirmed.error && <p role="alert" className="font-semibold text-danger">{confirmed.error}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={confirming} className="btn-primary">{t.confirm}</button>
            <button type="button" disabled={busy} onClick={() => start(() => cancelTwoStep())} className="btn-text">{t.cancel}</button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section aria-labelledby="start-title" className="card flex flex-col items-start gap-3 p-6">
      <h2 id="start-title" className="h2">{t.start}</h2>
      <p className="max-w-[65ch] text-muted">{t.appHelp}</p>
      <button type="button" disabled={busy} aria-busy={busy} onClick={() => start(() => startTwoStep())} className="btn-primary">{t.start}</button>
    </section>
  );
}
