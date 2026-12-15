"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { fmt } from "@/core/i18n";
import type { LogsMessages } from "@/modules/logs/messages";
import { addPoint, deleteReading, editPoint, pointActive, type FormState } from "./actions";

const START: FormState = { error: null };
type M = LogsMessages;

export type KindOption = { key: string; name: string; measure: string; min: string; max: string; every: string; strict: boolean };
export type PointFields = { id: string; name: string; kind: string; measure: string; min: string; max: string; every: string; placeId: string };

const EVERY = ["twice", "daily", "weekly", "monthly", "none"] as const;

/**
 * En mätpunkt: vad som mäts, sorten, enheten, gränserna, hur ofta och platsen. Sorten fyller i enheten och
 * gränsen, som sedan går att ändra. Ny när `point` saknas.
 */
export function PointForm({ m, kinds, places, point }: { m: M; kinds: KindOption[]; places: { id: string; name: string }[]; point?: PointFields }) {
  const [state, action, pending] = useActionState(point ? editPoint.bind(null, point.id) : addPoint, START);
  const [f, setF] = useState({ kind: point?.kind ?? "", measure: point?.measure ?? "", min: point?.min ?? "", max: point?.max ?? "", every: point?.every ?? "daily" });
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done && !point) {
      ref.current?.reset();
      setF({ kind: "", measure: "", min: "", max: "", every: "daily" });
    }
  }, [state.done, point]);
  const id = point ? "edit-point" : "new-point";
  const kind = kinds.find((k) => k.key === f.kind);
  const every: Record<(typeof EVERY)[number], string> = { twice: m.everyTwice, daily: m.everyDaily, weekly: m.everyWeekly, monthly: m.everyMonthly, none: m.everyNone };
  // Sorten fyller i enheten, gränsen och hur ofta. Det går att ändra efteråt.
  const pick = (key: string) => {
    const k = kinds.find((x) => x.key === key);
    setF((prev) => (k ? { kind: key, measure: k.measure, min: k.min, max: k.max, every: k.every || prev.every } : { ...prev, kind: "" }));
  };
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className="label">{m.name}</label>
          <input id={`${id}-name`} name="name" defaultValue={point?.name} required minLength={2} maxLength={80} autoComplete="off" className="field" />
          {!point && <p className="pt-1.5 text-[13px] text-muted">{m.nameHelp}</p>}
        </div>
        <div>
          <label htmlFor={`${id}-kind`} className="label">{m.kind}</label>
          <select id={`${id}-kind`} name="kind" value={f.kind} onChange={(e) => pick(e.target.value)} className="field">
            <option value="">{m.kindOwn}</option>
            {kinds.map((k) => <option key={k.key} value={k.key}>{k.name}</option>)}
          </select>
          <p className="pt-1.5 text-[13px] text-muted">{kind?.strict ? fmt(m.kindStrict, { kind: kind.name }) : m.kindHelp}</p>
        </div>
        <div>
          <label htmlFor={`${id}-measure`} className="label">{m.measure}</label>
          <input id={`${id}-measure`} name="measure" value={f.measure} onChange={(e) => setF((p) => ({ ...p, measure: e.target.value }))} maxLength={12} autoComplete="off" className="field" />
          <p className="pt-1.5 text-[13px] text-muted">{m.measureHelp}</p>
        </div>
        <div>
          <label htmlFor={`${id}-every`} className="label">{m.every}</label>
          <select id={`${id}-every`} name="every" value={f.every} onChange={(e) => setF((p) => ({ ...p, every: e.target.value }))} className="field">
            {EVERY.map((e) => <option key={e} value={e}>{every[e]}</option>)}
          </select>
          <p className="pt-1.5 text-[13px] text-muted">{m.everyHelp}</p>
        </div>
        <div>
          <label htmlFor={`${id}-min`} className="label">{m.min}</label>
          <input id={`${id}-min`} name="min" value={f.min} onChange={(e) => setF((p) => ({ ...p, min: e.target.value }))} inputMode="decimal" maxLength={12} autoComplete="off" className="field" />
        </div>
        <div>
          <label htmlFor={`${id}-max`} className="label">{m.max}</label>
          <input id={`${id}-max`} name="max" value={f.max} onChange={(e) => setF((p) => ({ ...p, max: e.target.value }))} inputMode="decimal" maxLength={12} autoComplete="off" className="field" />
        </div>
      </div>
      <p className="text-[13px] text-muted">{m.limitHelp}</p>
      {places.length > 0 && (
        <div className="max-w-md">
          <label htmlFor={`${id}-place`} className="label">{m.place}</label>
          <select id={`${id}-place`} name="placeId" defaultValue={point?.placeId ?? ""} className="field">
            <option value="">{m.noPlace}</option>
            {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <p className="pt-1.5 text-[13px] text-muted">{m.placeHelp}</p>
        </div>
      )}
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className={`${point ? "btn-secondary" : "btn-primary"} self-start`}>{point ? m.save : m.create}</button>
    </form>
  );
}

/** Används inte längre, eller används igen. */
export function ActiveButton({ m, id, active }: { m: M; id: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(() => pointActive(id, !active))} className="btn-secondary self-start">
      {active ? m.turnOff : m.turnOn}
    </button>
  );
}

/** Tar bort ett mätvärde som lagts in fel, efter en fråga. */
export function RemoveReading({ m, id, label }: { m: M; id: string; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button" disabled={pending} aria-label={label}
      onClick={() => {
        if (window.confirm(m.confirmRemove)) start(() => deleteReading(id));
      }}
      className="flex min-h-12 items-center text-sm font-semibold whitespace-nowrap text-danger underline"
    >
      {m.remove}
    </button>
  );
}
