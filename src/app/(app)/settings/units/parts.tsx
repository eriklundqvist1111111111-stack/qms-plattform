"use client";

import { useActionState, useEffect, useRef } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { Messages } from "@/core/i18n";
import { fmt } from "@/core/i18n";
import { SwitchButton } from "../../units/parts";
import { createUnit, type UnitState } from "./actions";

/** Formuläret för en ny enhet. När den är tillagd går det att byta dit direkt. */
export function AddUnitForm({ u }: { u: Messages["units"] }) {
  const [state, action, pending] = useActionState<UnitState, FormData>(createUnit, {});
  const ref = useRef<HTMLFormElement>(null);
  const last = useRef("");
  useEffect(() => {
    if (state.added) {
      last.current = String(new FormData(ref.current!).get("name") ?? "").trim();
      ref.current?.reset();
    }
  }, [state.added]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex max-w-xl flex-col gap-3">
      <div>
        <label htmlFor="unit-name" className="label">{u.name}</label>
        <input id="unit-name" name="name" required minLength={2} maxLength={100} autoComplete="off" className="field" aria-describedby="unit-name-help" />
        <p id="unit-name-help" className="pt-1.5 text-[13px] text-muted">{u.nameHelp}</p>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.added && !pending && (
        <div role="status" className="flex flex-col items-start gap-2 rounded-2xl bg-ok-bg p-4 text-ok">
          <p className="font-semibold">{state.added}</p>
          {state.userId && <SwitchButton userId={state.userId} label={fmt(u.switchTo, { name: last.current || u.title })} />}
        </div>
      )}
      <button type="submit" disabled={pending} className="btn-primary self-start">{u.add}</button>
    </form>
  );
}
