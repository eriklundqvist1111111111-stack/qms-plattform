"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { AllergenMessages } from "@/modules/allergens/messages";
import { addDish, confirmList, deleteDish, editDish, type FormState } from "./actions";

const START: FormState = { error: null };
type M = AllergenMessages;

const CHECK = "mt-0.5 size-5 shrink-0 accent-[var(--color-brand)]";

export type AllergenOption = { key: string; name: string; detail: string };
export type DishFields = { id: string; name: string; heading: string; allergens: string[]; guestNote: string };

/**
 * En rätt: namnet, rubriken på menyn, allergenerna och en rad till gästen. Antingen kryssas minst en
 * allergen, eller Inga av de 14: väljer man det ena släcks det andra. Ny när `dish` saknas.
 */
export function DishForm({ m, options, headings, dish }: { m: M; options: AllergenOption[]; headings: string[]; dish?: DishFields }) {
  const [state, action, pending] = useActionState(dish ? editDish.bind(null, dish.id) : addDish, START);
  const [chosen, setChosen] = useState<string[]>(dish?.allergens ?? []);
  const [none, setNone] = useState(dish ? dish.allergens.length === 0 : false);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done && !dish) {
      ref.current?.reset();
      setChosen([]);
      setNone(false);
    }
  }, [state.done, dish]);
  const id = dish ? "edit-dish" : "new-dish";
  const toggle = (key: string) => {
    setNone(false);
    setChosen((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4 pb-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className="label">{m.name}</label>
          <input id={`${id}-name`} name="name" defaultValue={dish?.name} required maxLength={80} autoComplete="off" className="field" />
        </div>
        <div>
          <label htmlFor={`${id}-heading`} className="label">{m.heading}</label>
          <input id={`${id}-heading`} name="heading" defaultValue={dish?.heading} maxLength={40} autoComplete="off" list={`${id}-headings`} className="field" />
          <datalist id={`${id}-headings`}>{headings.map((h) => <option key={h} value={h} />)}</datalist>
          <p className="pt-1.5 text-[13px] text-muted">{m.headingHelp}</p>
        </div>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="label">{m.allergens}</legend>
        <p className="text-[13px] text-muted">{m.allergensHelp}</p>
        <div className="grid gap-x-4 sm:grid-cols-2">
          {options.map((a) => (
            <label key={a.key} className="flex min-h-12 items-start gap-3 py-2">
              <input type="checkbox" name="allergens" value={a.key} checked={chosen.includes(a.key)} onChange={() => toggle(a.key)} className={CHECK} />
              <span><b className="font-semibold">{a.name}</b>{a.detail && <span className="block text-sm text-muted">{a.detail}</span>}</span>
            </label>
          ))}
        </div>
        <label className="flex min-h-12 items-start gap-3 border-t border-line py-3">
          <input
            type="checkbox" name="none" value="1" checked={none} className={CHECK}
            onChange={(e) => {
              setNone(e.target.checked);
              if (e.target.checked) setChosen([]);
            }}
          />
          <b className="font-semibold">{m.noneOption}</b>
        </label>
      </fieldset>
      <div className="max-w-xl">
        <label htmlFor={`${id}-note`} className="label">{m.guestNote}</label>
        <input id={`${id}-note`} name="guestNote" defaultValue={dish?.guestNote} maxLength={120} autoComplete="off" className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.guestNoteHelp}</p>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className="btn-primary self-start">{dish ? m.save : m.create}</button>
    </form>
  );
}

/** Hela listan stämmer: sparar dagen och vem som kontrollerade. */
export function ReviewButton({ m }: { m: M }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <button type="button" disabled={pending} onClick={() => start(async () => { await confirmList(); setDone(true); })} className="btn-primary self-start">{m.reviewButton}</button>
      {done && !pending && <p role="status" className="font-semibold text-ok">{m.reviewDone}</p>}
    </div>
  );
}

/** Tar bort rätten, efter en fråga. */
export function RemoveDish({ m, id }: { m: M; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button" disabled={pending} className="btn-secondary self-start"
      onClick={() => {
        if (window.confirm(m.confirmRemove)) start(() => deleteDish(id));
      }}
    >
      {m.remove}
    </button>
  );
}
