"use client";

import { useActionState } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { Messages } from "@/core/i18n";
import { copyShared, type ShareState } from "./actions";

type Props = { u: Messages["units"]; items: { key: string; label: string; detail: string }[]; targets: { unitId: string; name: string }[] };

/** Vad som ska kopieras, och till vilka enheter. Efteråt står det vad som lades till på varje enhet. */
export function ShareForm({ u, items, targets }: Props) {
  const [state, action, pending] = useActionState<ShareState, FormData>(copyShared, {});
  const box = "size-5 shrink-0 accent-[var(--color-brand)]";
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-5">
      <fieldset className="flex flex-col">
        <legend className="pb-1 font-semibold">{u.shareWhat}</legend>
        {items.map((it) => (
          <div key={it.key} className="flex flex-col py-1">
            <label className="flex min-h-12 cursor-pointer items-center gap-3">
              <input type="checkbox" name="what" value={it.key} defaultChecked className={box} />
              <span className="font-semibold">{it.label}</span>
            </label>
            <p className="pb-1 pl-8 text-sm text-muted">{it.detail}</p>
          </div>
        ))}
      </fieldset>
      <fieldset className="flex flex-col">
        <legend className="pb-1 font-semibold">{u.shareTo}</legend>
        {targets.map((t) => (
          <label key={t.unitId} className="flex min-h-12 cursor-pointer items-center gap-3">
            <input type="checkbox" name="to" value={t.unitId} className={box} />
            <span>{t.name}</span>
          </label>
        ))}
      </fieldset>
      <p className="text-sm text-muted">{u.shareRule}</p>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.lines && !pending && (
        <div role="status" className="flex flex-col gap-1 rounded-2xl bg-ok-bg p-4 text-ok">
          <p className="font-semibold">{u.shareDone}</p>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
            {state.lines.map((l) => <li key={l}>{l}</li>)}
          </ul>
        </div>
      )}
      <button type="submit" disabled={pending} className="btn-primary self-start">{pending ? u.shareCopying : u.shareCopy}</button>
    </form>
  );
}
