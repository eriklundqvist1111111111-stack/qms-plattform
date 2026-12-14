"use client";

import { useActionState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { CheckMessages } from "@/modules/checks/messages";
import { INTERVALS, intervalLabel } from "@/modules/checks/rules";
import { createChecklist, setChecklistActive, updateChecklist, type FormState } from "./actions";

type Option = { id: string; name: string };
type Checklist = { name: string; note: string; items: string[]; interval: string; nextAt: string; ownerId: string | null; placeId: string | null; viaQr: boolean };
const START: FormState = { error: null };

/** Fälten om en checklista: vad, hur ofta, nästa gång, ansvarig, plats och punkterna. */
function Fields({ m, people, places, today, checklist }: { m: CheckMessages; people: Option[]; places: Option[]; today: string; checklist?: Partial<Checklist> }) {
  return (
    <>
      <div>
        <label htmlFor="chk-name" className="label">{m.name}</label>
        <input id="chk-name" name="name" defaultValue={checklist?.name} required maxLength={120} className="field" />
        {!checklist && <p className="pt-1.5 text-[13px] text-muted">{m.nameHelp}</p>}
      </div>
      <div>
        <label htmlFor="chk-items" className="label">{m.items}</label>
        <textarea id="chk-items" name="items" defaultValue={checklist?.items?.join("\n")} required rows={8} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.itemsHelp}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="chk-interval" className="label">{m.interval}</label>
          <select id="chk-interval" name="interval" defaultValue={checklist?.interval ?? "m1"} className="field">
            {INTERVALS.map((i) => <option key={i} value={i}>{intervalLabel(i, m)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="chk-next" className="label">{m.nextAt}</label>
          <input id="chk-next" name="nextAt" type="date" defaultValue={checklist?.nextAt ?? today} required className="field" />
        </div>
        <div>
          <label htmlFor="chk-owner" className="label">{m.owner}</label>
          <select id="chk-owner" name="ownerId" defaultValue={checklist?.ownerId ?? ""} className="field">
            <option value="">{m.noOwner}</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="chk-place" className="label">{m.place}</label>
          <select id="chk-place" name="placeId" defaultValue={checklist?.placeId ?? ""} className="field">
            <option value="">{m.noPlace}</option>
            {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      </div>
      <label className="flex min-h-12 items-start gap-3 font-semibold">
        <input type="checkbox" name="viaQr" value="1" defaultChecked={checklist?.viaQr} className="mt-1 size-5 shrink-0 accent-[var(--color-brand)]" />
        <span className="flex flex-col gap-1">
          {m.viaQr}
          <small className="text-sm font-normal text-muted">{m.viaQrHelp}</small>
        </span>
      </label>
      <div>
        <label htmlFor="chk-note" className="label">{m.note}</label>
        <textarea id="chk-note" name="note" defaultValue={checklist?.note} maxLength={1000} rows={2} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.noteHelp}</p>
      </div>
    </>
  );
}

/** `prefill`: ett förslag från företagets paket, som går att ändra innan det sparas. */
export function NewChecklistForm({ m, people, places, today, prefill }: { m: CheckMessages; people: Option[]; places: Option[]; today: string; prefill?: Pick<Checklist, "name" | "note" | "items" | "interval"> }) {
  const [state, action, pending] = useActionState(createChecklist, START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4">
      <Fields m={m} people={people} places={places} today={today} checklist={prefill} />
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.create}</button>
    </form>
  );
}

export function EditChecklistForm({ m, id, people, places, today, checklist }: { m: CheckMessages; id: string; people: Option[]; places: Option[]; today: string; checklist: Checklist }) {
  const [state, action, pending] = useActionState(updateChecklist.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4 pt-3 pb-4">
      <Fields m={m} people={people} places={places} today={today} checklist={checklist} />
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.save}</button>
    </form>
  );
}

export function ActiveButton({ m, id, active }: { m: CheckMessages; id: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-1">
      <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => setChecklistActive(id, !active))} className={`min-h-12 self-start text-sm font-semibold underline ${active ? "text-danger" : "text-brand-text"}`}>
        {active ? m.switchOff : m.switchOn}
      </button>
      <p className="text-[13px] text-muted">{m.offHelp}</p>
    </div>
  );
}
