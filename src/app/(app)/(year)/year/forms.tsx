"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { addMonths, isIsoDate } from "@/core/dates";
import { fmt } from "@/core/i18n";
import type { YearMessages } from "@/modules/year/messages";
import { INTERVALS, intervalLabel } from "@/modules/year/rules";
import { completeActivity, createActivity, deleteActivity, updateActivity, type FormState } from "./actions";

type Option = { id: string; name: string };
type Activity = { name: string; intervalMonths: number; nextAt: string; ownerId: string | null; note: string };
const START: FormState = { error: null };

function Message({ state, saved }: { state: FormState; saved?: string }) {
  if (state.error) return <p role="alert" className="font-semibold text-danger">{state.error}</p>;
  return state.done && saved ? <p role="status" className="font-semibold text-ok">{saved}</p> : null;
}

/** Fälten om aktiviteten: vad, hur ofta, nästa gång, ansvarig och en anteckning. */
function ActivityFields({ m, people, suggestions, activity, today }: { m: YearMessages; people: Option[]; suggestions?: string[]; activity?: Activity; today: string }) {
  return (
    <>
      <div>
        <label htmlFor="act-name" className="label">{m.name}</label>
        <input id="act-name" name="name" defaultValue={activity?.name} required maxLength={200} list={suggestions ? "act-suggestions" : undefined} className="field" />
        {suggestions && (
          <>
            <datalist id="act-suggestions">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
            <p className="pt-1.5 text-[13px] text-muted">{m.nameHelp}</p>
          </>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="act-interval" className="label">{m.interval}</label>
          <select id="act-interval" name="intervalMonths" defaultValue={activity?.intervalMonths ?? 12} className="field">
            {INTERVALS.map((n) => <option key={n} value={n}>{intervalLabel(n, m)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="act-next" className="label">{m.nextAt}</label>
          <input id="act-next" name="nextAt" type="date" defaultValue={activity?.nextAt ?? today} required className="field" />
        </div>
        <div>
          <label htmlFor="act-owner" className="label">{m.owner}</label>
          <select id="act-owner" name="ownerId" defaultValue={activity?.ownerId ?? ""} className="field">
            <option value="">{m.noOwner}</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="act-note" className="label">{m.note}</label>
        <textarea id="act-note" name="note" defaultValue={activity?.note} maxLength={1000} rows={2} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.noteHelp}</p>
      </div>
    </>
  );
}

export function NewActivityForm({ m, people, suggestions, today }: { m: YearMessages; people: Option[]; suggestions: string[]; today: string }) {
  const [state, action, pending] = useActionState(createActivity, START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4">
      <ActivityFields m={m} people={people} suggestions={suggestions} today={today} />
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.create}</button>
    </form>
  );
}

export function EditActivityForm({ m, save, saved, id, people, activity, today }: { m: YearMessages; save: string; saved: string; id: string; people: Option[]; activity: Activity; today: string }) {
  const [state, action, pending] = useActionState(updateActivity.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4 pt-3">
      <ActivityFields m={m} people={people} activity={activity} today={today} />
      <Message state={state} saved={saved} />
      <button type="submit" disabled={pending} className="btn-secondary self-start">{save}</button>
    </form>
  );
}

/** Markera som gjord: datumet (i dag från början) och en rad om hur det gick. Visar när nästa gång blir. */
export function DoneForm({ m, id, intervalMonths, today }: { m: YearMessages; id: string; intervalMonths: number; today: string }) {
  const [state, action, pending] = useActionState(completeActivity.bind(null, id), START);
  const [doneAt, setDoneAt] = useState(today);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) ref.current?.reset();
  }, [state.done]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <p className="text-sm text-muted">{m.doneHelp}</p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          <label htmlFor="done-at" className="label">{m.doneAt}</label>
          <input id="done-at" name="doneAt" type="date" value={doneAt} max={today} onChange={(e) => setDoneAt(e.target.value)} required className="field" />
        </div>
        <div>
          <label htmlFor="done-note" className="label">{m.doneNote}</label>
          <input id="done-note" name="note" maxLength={1000} className="field" />
        </div>
      </div>
      <p className="-mt-1 text-[13px] text-muted">{m.doneNoteHelp}</p>
      {isIsoDate(doneAt) && <p className="id text-muted">{fmt(m.nextWillBe, { date: addMonths(doneAt, intervalMonths) })}</p>}
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.markDone}</button>
    </form>
  );
}

export function DeleteForm({ m, id }: { m: YearMessages; id: string }) {
  const [state, action, pending] = useActionState(deleteActivity.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pt-3">
      <p className="text-sm text-muted">{m.removeHelp}</p>
      <label className="flex min-h-12 items-center gap-2 text-sm font-semibold">
        <input type="checkbox" name="confirm" value="1" className="size-5 accent-[var(--color-brand)]" />
        {m.removeConfirm}
      </label>
      <Message state={state} />
      <button type="submit" disabled={pending} className="min-h-12 self-start rounded-2xl border border-danger px-5 text-[15px] font-semibold text-danger hover:bg-danger-bg disabled:opacity-60">{m.remove}</button>
    </form>
  );
}
