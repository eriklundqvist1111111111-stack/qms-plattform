"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { fmt, type Messages } from "@/core/i18n";
import { createLink, revokeLink, type LinkState } from "./actions";

type M = Messages["readLinks"];

/** Ny läslänk: vem den är till och hur länge den gäller. Länken visas en gång, direkt efteråt. */
export function LinkForm({ m, days, max }: { m: M; days: number; max: number }) {
  const [state, action, pending] = useActionState(createLink, {} as LinkState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.link) ref.current?.reset();
  }, [state.link]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <div>
          <label htmlFor="link-name" className="label">{m.name}</label>
          <input id="link-name" name="name" required minLength={2} maxLength={100} autoComplete="off" className="field" />
          <p className="pt-1.5 text-[13px] text-muted">{m.nameHelp}</p>
        </div>
        <div>
          <label htmlFor="link-days" className="label">{m.days}</label>
          <input id="link-days" name="days" type="number" inputMode="numeric" min={1} max={max} defaultValue={days} required className="field" />
          <p className="pt-1.5 text-[13px] text-muted">{m.daysHelp}</p>
        </div>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.link && !pending && (
        <div role="status" className="flex flex-col gap-2 rounded-xl bg-brand-soft p-3.5 text-brand-deep">
          <p className="font-semibold">{fmt(m.created, { name: state.name ?? "", day: state.until ?? "" })}</p>
          <p className="text-sm">{fmt(m.copy, { name: state.name ?? "" })}</p>
          <input readOnly value={state.link} aria-label={fmt(m.linkLabel, { name: state.name ?? "" })} onFocus={(e) => e.currentTarget.select()} className="field id" />
        </div>
      )}
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.create}</button>
    </form>
  );
}

export function RevokeButton({ m, id }: { m: M; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      onClick={() => {
        if (window.confirm(m.confirmRevoke)) start(() => revokeLink(id));
      }}
      className="btn-secondary"
    >
      {m.revoke}
    </button>
  );
}
