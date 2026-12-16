"use client";

import { useActionState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { fmt, type Messages } from "@/core/i18n";
import { cancelLoginCode, loginCode } from "../actions";

export function CodeForm({ m, email, days }: { m: Messages["login"]; email: string; days: number }) {
  const [error, action, pending] = useActionState(loginCode, null);
  const [leaving, leave] = useTransition();
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="glass flex flex-col gap-4 rounded-[32px] p-6">
      <h1 className="h1">{m.codeTitle}</h1>
      <p className="text-muted">{fmt(m.codeLead, { email })}</p>
      <div>
        <label htmlFor="code" className="label">{m.code}</label>
        <input id="code" name="code" type="text" inputMode="text" autoComplete="one-time-code" autoCapitalize="characters" autoFocus required maxLength={20} aria-describedby="code-help" className="field id text-xl tracking-widest" />
        <p id="code-help" className="mt-1 text-sm text-muted">{m.codeHelp}</p>
      </div>
      <label className="flex min-h-12 items-center gap-3">
        <input type="checkbox" name="trust" className="size-5" />
        <span>{fmt(m.codeTrust, { days })}</span>
      </label>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{m.codeSubmit}</button>
      <button type="button" disabled={leaving} onClick={() => leave(() => cancelLoginCode())} className="btn-text justify-center">{m.codeCancel}</button>
    </form>
  );
}
