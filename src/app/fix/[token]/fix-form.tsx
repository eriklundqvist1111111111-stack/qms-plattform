"use client";

import { useActionState } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { fmt } from "@/core/i18n";
import type { ReportMessages } from "@/modules/reports/messages";
import { fixByLink } from "./actions";

/** Formuläret bakom engångslänken: namn, vad som gjordes, och varför det hände om man vet. */
export function FixForm({ m, token, company }: { m: ReportMessages; token: string; company: string }) {
  const [state, action, pending] = useActionState(fixByLink.bind(null, token), {});
  if (state.done) return <p role="status" className="rounded-2xl bg-ok-bg p-5 text-xl font-semibold text-ok">{fmt(m.fixThanks, { company })}</p>;
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4">
      <div>
        <label htmlFor="fix-what" className="label">{m.fix}</label>
        <textarea id="fix-what" name="fix" required maxLength={2000} rows={3} className="field" />
      </div>
      <div>
        <label htmlFor="fix-cause" className="label">{m.fixCauseOptional}</label>
        <textarea id="fix-cause" name="cause" maxLength={2000} rows={2} className="field" />
      </div>
      <div>
        <label htmlFor="fix-name" className="label">{m.fixerName}</label>
        <input id="fix-name" name="name" required minLength={2} maxLength={100} autoComplete="name" className="field" />
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{m.fixSend}</button>
    </form>
  );
}
