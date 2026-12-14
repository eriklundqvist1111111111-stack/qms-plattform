"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { Messages } from "@/core/i18n";
import { addPlace, renamePlace, setPlaceActive } from "./actions";

type S = Messages["settings"];

export function AddPlaceForm({ s }: { s: S }) {
  const [state, action, pending] = useActionState(addPlace, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state.ok]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-2">
      <label htmlFor="place-name" className="label mb-0">{s.placeName}</label>
      <div className="flex flex-wrap gap-2">
        <input id="place-name" name="name" required maxLength={80} className="field min-w-0 flex-1 basis-56" />
        <button type="submit" disabled={pending} className="btn-primary">{s.placeAdd}</button>
      </div>
      <p className="text-[13px] text-muted">{s.placeNameHelp}</p>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
    </form>
  );
}

/** Byt namn på en plats, och stäng av eller sätt på den. */
export function PlaceControls({ s, id, name, active }: { s: S; id: string; name: string; active: boolean }) {
  const [state, action, pending] = useActionState(renamePlace.bind(null, id), {});
  const [working, start] = useTransition();
  return (
    <div className="flex basis-full flex-col gap-2">
      <form onSubmit={keepOnError(action)} aria-busy={pending || working} className="flex flex-wrap items-center gap-2">
        <input name="name" defaultValue={name} aria-label={`${s.placeRename}: ${name}`} required maxLength={80} className="field min-w-0 flex-1 basis-48" />
        <button type="submit" disabled={pending} className="btn-text text-sm">{s.placeRename}</button>
        <button type="button" disabled={working} onClick={() => start(() => setPlaceActive(id, !active))} className={`min-h-12 text-sm font-semibold underline ${active ? "text-danger" : "text-brand-text"}`}>
          {active ? s.placeOff : s.placeOn}
        </button>
      </form>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.ok && !pending && <p role="status" className="font-semibold text-ok">{s.saved}</p>}
    </div>
  );
}
