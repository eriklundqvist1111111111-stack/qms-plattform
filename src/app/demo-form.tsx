"use client";

import { useActionState } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { fmt, type Messages } from "@/core/i18n";
import { requestDemo } from "./actions";

/** Anmälan till demon: namn, företag och e-post. */
export function DemoForm({ m }: { m: Messages["start"] }) {
  const [state, action, pending] = useActionState(requestDemo, {});
  if (state.sentTo) return <p role="status" className="rounded-2xl bg-ok-bg p-4 font-semibold text-ok">{fmt(m.demoThanks, { email: state.sentTo })}</p>;
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <div>
        <label htmlFor="demo-name" className="label">{m.demoName}</label>
        <input id="demo-name" name="name" autoComplete="name" required minLength={2} maxLength={100} className="field" />
      </div>
      <div>
        <label htmlFor="demo-company" className="label">{m.demoCompany}</label>
        <input id="demo-company" name="company" autoComplete="organization" required maxLength={100} className="field" />
      </div>
      <div>
        <label htmlFor="demo-email" className="label">{m.demoEmail}</label>
        <input id="demo-email" name="email" type="email" autoComplete="email" required maxLength={200} className="field" />
      </div>
      {/* Syns inte för människor: en robot som fyller i fältet sorteras bort. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="demo-website">Website</label>
        <input id="demo-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{m.demoSend}</button>
      <p className="text-[13px] leading-[18px] text-muted">{m.demoPrivacy}</p>
    </form>
  );
}
