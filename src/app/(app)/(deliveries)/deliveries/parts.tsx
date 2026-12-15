"use client";

import { useActionState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { DeliveriesMessages } from "@/modules/deliveries/messages";
import { deleteDelivery, savePlaces, type FormState } from "./actions";

const START: FormState = { error: null };
type M = DeliveriesMessages;

/** Platserna där leveranser tas emot via QR-koden: en kryssruta per plats. Ingen vald = alla. */
export function PlacesForm({ m, places }: { m: M; places: { id: string; name: string; chosen: boolean }[] }) {
  const [state, action, pending] = useActionState(savePlaces, START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <fieldset className="flex flex-col">
        <legend className="sr-only">{m.placesTitle}</legend>
        {places.map((p) => (
          <label key={p.id} className="flex min-h-12 cursor-pointer items-center gap-3">
            <input type="checkbox" name="place" value={p.id} defaultChecked={p.chosen} className="size-5 accent-brand" />
            <span>{p.name}</span>
          </label>
        ))}
      </fieldset>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.placesSaved}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{pending ? m.saving : m.placesSave}</button>
    </form>
  );
}

/** Tar bort en leverans som lagts in fel, efter en fråga. */
export function RemoveDelivery({ m, id }: { m: M; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button" disabled={pending}
      onClick={() => {
        if (window.confirm(m.confirmRemove)) start(() => deleteDelivery(id));
      }}
      className="btn-secondary self-start"
    >
      {m.remove}
    </button>
  );
}
