"use client";

import { useActionState } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { Messages } from "@/core/i18n";
import { forgot, type ForgotState } from "./actions";

export function ForgotForm({ m }: { m: Messages["forgot"] }) {
  const [state, action, pending] = useActionState(forgot, { done: false } as ForgotState);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="glass flex flex-col gap-4 rounded-[32px] p-6">
      <h1 className="h1">{m.title}</h1>
      <p className="text-muted">{m.lead}</p>
      <div>
        <label htmlFor="forgot-email" className="label">{m.email}</label>
        <input id="forgot-email" name="email" type="email" autoComplete="email" required maxLength={200} className="field" />
      </div>
      {state.done && <p role="status" className="font-semibold text-ok">{m.done}</p>}
      {state.off && <p role="status" className="font-semibold">{m.off}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{m.submit}</button>
    </form>
  );
}
