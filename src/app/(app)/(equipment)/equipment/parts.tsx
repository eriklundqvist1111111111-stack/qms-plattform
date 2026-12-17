"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { FieldError } from "@/components/app/field-error";
import { keepOnError } from "@/components/app/keep-on-error";
import type { EquipmentMessages } from "@/modules/equipment/messages";
import { addEquipment, checkActive, createCheck, createRecord, deleteRecord, editCheck, editEquipment, equipmentActive, type FormState } from "./actions";

const START: FormState = { error: null };
type M = EquipmentMessages;
type Option = { id: string; name: string };

/** Fälten som visar sitt eget fel. */
const FIELDS = new Set(["actionTitle", "doneAt", "lastAt", "location", "months", "name", "nextAt", "note", "tag"]);

const CHECK = "size-5 shrink-0 accent-[var(--color-brand)]";

function Result({ state, pending, saved }: { state: FormState; pending: boolean; saved: string }) {
  return (
    <>
      {/* Ett fel som gäller ett fält står vid fältet (FieldError). Här står det som gäller hela formuläret. */}
      {state.error && !(state.field && FIELDS.has(state.field)) && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{saved}</p>}
    </>
  );
}

export type EquipmentFields = { id: string; name: string; tag: string; placeId: string; ownerId: string; note: string };

/** En utrustning: vad det är, märkningen, var den står och vem som ansvarar. Ny när `equipment` saknas. */
export function EquipmentForm({ m, users, places, equipment }: { m: M; users: Option[]; places: Option[]; equipment?: EquipmentFields }) {
  const [state, action, pending] = useActionState(equipment ? editEquipment.bind(null, equipment.id) : addEquipment, START);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done && !equipment) ref.current?.reset();
  }, [state.done, equipment]);
  const id = equipment ? "edit-equipment" : "new-equipment";
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className="label">{m.name}</label>
          <input id={`${id}-name`} name="name" defaultValue={equipment?.name} required minLength={2} maxLength={120} autoComplete="off" className="field" />
          <FieldError state={state} name="name" id={`${id}-name`} />
          {!equipment && <p className="pt-1.5 text-[13px] text-muted">{m.nameHelp}</p>}
        </div>
        <div>
          <label htmlFor={`${id}-tag`} className="label">{m.tag}</label>
          <input id={`${id}-tag`} name="tag" defaultValue={equipment?.tag} maxLength={40} autoComplete="off" className="field" />
          <FieldError state={state} name="tag" id={`${id}-tag`} />
          <p className="pt-1.5 text-[13px] text-muted">{m.tagHelp}</p>
        </div>
        {places.length > 0 && (
          <div>
            <label htmlFor={`${id}-place`} className="label">{m.place}</label>
            <select id={`${id}-place`} name="placeId" defaultValue={equipment?.placeId ?? ""} className="field">
              <option value="">{m.noPlace}</option>
              {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <p className="pt-1.5 text-[13px] text-muted">{m.placeHelp}</p>
          </div>
        )}
        <div>
          <label htmlFor={`${id}-owner`} className="label">{m.owner}</label>
          <select id={`${id}-owner`} name="ownerId" defaultValue={equipment?.ownerId ?? ""} className="field">
            <option value="">{m.noOwner}</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <p className="pt-1.5 text-[13px] text-muted">{m.ownerHelp}</p>
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-note`} className="label">{m.note}</label>
        <textarea id={`${id}-note`} name="note" defaultValue={equipment?.note} rows={2} maxLength={1000} className="field" />
          <FieldError state={state} name="note" id={`${id}-note`} />
      </div>
      <Result state={state} pending={pending} saved={m.saved} />
      <button type="submit" disabled={pending} className={`${equipment ? "btn-secondary" : "btn-primary"} self-start`}>{equipment ? m.save : m.create}</button>
    </form>
  );
}

/** Används inte längre / används igen. */
export function ActiveButton({ id, active, label }: { id: string; active: boolean; label: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => equipmentActive(id, active))} className="btn-secondary self-start">{label}</button>;
}

/** Gäller inte längre / gäller igen, för något som görs regelbundet. */
export function CheckActiveButton({ id, active, label }: { id: string; active: boolean; label: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => checkActive(id, active))} className="min-h-12 self-start text-left text-sm font-semibold text-brand-text underline">{label}</button>;
}

export type Suggestion = { name: string; blocks: boolean };

/**
 * Något som ska göras regelbundet: vad, hur ofta, och om utrustningen spärras när det har gått ut. Ett nytt
 * kan också få dagen då det gjordes senast. Förslagen fyller i namnet och spärren.
 */
export function CheckForm({ m, equipmentId, today, suggestions = [], check }: { m: M; equipmentId: string; today: string; suggestions?: Suggestion[]; check?: { id: string; name: string; months: number; blocks: boolean } }) {
  const [state, action, pending] = useActionState(check ? editCheck.bind(null, check.id) : createCheck.bind(null, equipmentId), START);
  const [name, setName] = useState(check?.name ?? "");
  const [blocks, setBlocks] = useState(check?.blocks ?? false);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done && !check) {
      ref.current?.reset();
      setName("");
      setBlocks(false);
    }
  }, [state.done, check]);
  const id = check ? `check-${check.id}` : "new-check";
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      {suggestions.length > 0 && (
        <fieldset>
          <legend className="label">{m.suggestions}</legend>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => {
                  setName(s.name);
                  setBlocks(s.blocks);
                }}
                className="min-h-12 rounded-full border border-line bg-card px-4 text-sm font-semibold text-ink hover:border-brand"
              >
                {s.name}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className="label">{m.checkName}</label>
          <input id={`${id}-name`} name="name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} autoComplete="off" className="field" />
          <FieldError state={state} name="name" id={`${id}-name`} />
        </div>
        <div>
          <label htmlFor={`${id}-months`} className="label">{m.months}</label>
          <input id={`${id}-months`} name="months" type="number" inputMode="numeric" min={1} max={120} defaultValue={check?.months} required className="field" />
          <FieldError state={state} name="months" id={`${id}-months`} />
          <p className="pt-1.5 text-[13px] text-muted">{m.monthsHelp}</p>
        </div>
      </div>
      <div>
        <label className="flex min-h-12 items-center gap-3 py-1 leading-snug">
          <input id={`${id}-blocks`} type="checkbox" name="blocks" value="1" checked={blocks} onChange={(e) => setBlocks(e.target.checked)} className={CHECK} />
          {m.blocks}
        </label>
        <p className="text-[13px] text-muted">{m.blocksHelp}</p>
      </div>
      {!check && (
        <div className="max-w-xs">
          <label htmlFor={`${id}-last`} className="label">{m.lastAt}</label>
          <input id={`${id}-last`} name="lastAt" type="date" max={today} className="field" />
          <FieldError state={state} name="lastAt" id={`${id}-last`} />
          <p className="pt-1.5 text-[13px] text-muted">{m.lastAtHelp}</p>
        </div>
      )}
      <Result state={state} pending={pending} saved={m.saved} />
      <button type="submit" disabled={pending} className={`${check ? "btn-secondary" : "btn-primary"} self-start`}>{check ? m.save : m.createCheck}</button>
    </form>
  );
}

/** Registrerar att det är gjort: när, hur det gick, och var protokollet finns. Ett underkännande kan bli en åtgärd. */
export function RecordForm({ m, checkId, today }: { m: M; checkId: string; today: string }) {
  const [state, action, pending] = useActionState(createRecord.bind(null, checkId), START);
  const [result, setResult] = useState("ok");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) {
      ref.current?.reset();
      setResult("ok");
    }
  }, [state.done]);
  const id = `rec-${checkId}`;
  const failed = result === "failed";
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-done`} className="label">{m.doneAt}</label>
          <input id={`${id}-done`} name="doneAt" type="date" defaultValue={today} max={today} required className="field" />
          <FieldError state={state} name="doneAt" id={`${id}-done`} />
        </div>
        <fieldset className="flex flex-col">
          <legend className="label">{m.result}</legend>
          <div className="flex flex-wrap gap-x-6">
            {([["ok", m.resultOk], ["failed", m.resultFailed]] as const).map(([value, text]) => (
              <label key={value} className="flex min-h-12 items-center gap-3">
                <input type="radio" name="result" value={value} checked={result === value} onChange={() => setResult(value)} className={CHECK} />
                {text}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      {failed && <p className="rounded-xl bg-warn-bg p-3.5 text-sm text-warn">{m.failedHelp}</p>}
      <div>
        <label htmlFor={`${id}-note`} className="label">{m.recNote}</label>
        <textarea id={`${id}-note`} name="note" rows={2} maxLength={1000} className="field" />
          <FieldError state={state} name="note" id={`${id}-note`} />
        <p className="pt-1.5 text-[13px] text-muted">{m.recNoteHelp}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-location`} className="label">{m.location}</label>
          <input id={`${id}-location`} name="location" maxLength={300} className="field" />
          <FieldError state={state} name="location" id={`${id}-location`} />
        </div>
        {!failed && (
          <div>
            <label htmlFor={`${id}-next`} className="label">{m.nextAt}</label>
            <input id={`${id}-next`} name="nextAt" type="date" className="field" />
          <FieldError state={state} name="nextAt" id={`${id}-next`} />
            <p className="pt-1.5 text-[13px] text-muted">{m.nextAtHelp}</p>
          </div>
        )}
      </div>
      {failed && (
        <div>
          <label htmlFor={`${id}-action`} className="label">{m.actionTitle}</label>
          <input id={`${id}-action`} name="actionTitle" maxLength={200} className="field" />
          <FieldError state={state} name="actionTitle" id={`${id}-action`} />
          <p className="pt-1.5 text-[13px] text-muted">{m.actionHelp}</p>
        </div>
      )}
      <Result state={state} pending={pending} saved={m.saved} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.saveRecord}</button>
    </form>
  );
}

export function RemoveRecordButton({ m, id }: { m: M; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      onClick={() => {
        if (window.confirm(m.confirmRemove)) start(() => deleteRecord(id));
      }}
      className="min-h-12 self-start text-left text-sm font-semibold text-danger underline"
    >
      {m.removeRecord}
    </button>
  );
}
