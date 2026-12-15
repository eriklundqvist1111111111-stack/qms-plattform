"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { FireMessages } from "@/modules/fire/messages";
import type { Section } from "@/modules/fire/rules";
import { createDrill, saveSection, type FormState } from "./actions";

const START: FormState = { error: null };
type M = FireMessages;

/** Ramen kring en del: felet, "Sparat." och knappen. */
function SectionForm({ m, section, children }: { m: M; section: Section; children: React.ReactNode }) {
  const [state, action, pending] = useActionState(saveSection.bind(null, section), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      {children}
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.save}</button>
    </form>
  );
}

export function ResponsibilityForm({ m, info }: { m: M; info: { owner: string; ownerNote: string; landlord: string; leadName: string } }) {
  const [owner, setOwner] = useState(info.owner);
  const owners = [["own", m.ownerOwn], ["landlord", m.ownerLandlord], ["shared", m.ownerShared]] as const;
  return (
    <SectionForm m={m} section="responsibility">
      <fieldset className="flex flex-col">
        <legend className="label">{m.owner}</legend>
        {owners.map(([value, text]) => (
          <label key={value} className="flex min-h-12 items-center gap-3">
            <input type="radio" name="owner" value={value} checked={owner === value} onChange={() => setOwner(value)} className="size-5 shrink-0 accent-[var(--color-brand)]" />
            {text}
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor="fire-owner-note" className="label">{m.ownerNote}</label>
        <textarea id="fire-owner-note" name="ownerNote" defaultValue={info.ownerNote} rows={3} maxLength={2000} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.ownerNoteHelp}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="fire-landlord" className="label">{m.landlord}</label>
          <input id="fire-landlord" name="landlord" defaultValue={info.landlord} maxLength={200} className="field" />
        </div>
        <div>
          <label htmlFor="fire-lead" className="label">{m.leadName}</label>
          <input id="fire-lead" name="leadName" defaultValue={info.leadName} maxLength={120} className="field" />
        </div>
      </div>
    </SectionForm>
  );
}

/** En del med ett enda textfält: utrustningen, återsamlingsplatsen eller reglerna. */
export function TextSectionForm({ m, section, label, help, value, rows }: { m: M; section: "equipment" | "assembly" | "rules"; label: string; help: string; value: string; rows: number }) {
  const id = `fire-${section}`;
  return (
    <SectionForm m={m} section={section}>
      <div>
        <label htmlFor={id} className="label">{label}</label>
        {rows > 1 ? <textarea id={id} name={section} defaultValue={value} rows={rows} required className="field" /> : <input id={id} name={section} defaultValue={value} required maxLength={300} className="field" />}
        <p className="pt-1.5 text-[13px] text-muted">{help}</p>
      </div>
    </SectionForm>
  );
}

export function TrainingForm({ m, trainingAt, trainingNote, today }: { m: M; trainingAt: string; trainingNote: string; today: string }) {
  return (
    <SectionForm m={m} section="training">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="fire-training-at" className="label">{m.trainingAt}</label>
          <input id="fire-training-at" name="trainingAt" type="date" defaultValue={trainingAt} max={today} required className="field" />
        </div>
        <div>
          <label htmlFor="fire-training-note" className="label">{m.trainingNote}</label>
          <input id="fire-training-note" name="trainingNote" defaultValue={trainingNote} maxLength={300} className="field" />
        </div>
      </div>
    </SectionForm>
  );
}

/** En utrymningsövning: när, hur många, tiden, vad som fungerade, och vad som ska bli bättre. */
export function DrillForm({ m, checks, today }: { m: M; checks: { key: string; label: string }[]; today: string }) {
  const [state, action, pending] = useActionState(createDrill, START);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) ref.current?.reset();
  }, [state.done]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4 pb-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="drill-held" className="label">{m.heldAt}</label>
          <input id="drill-held" name="heldAt" type="date" defaultValue={today} max={today} required className="field" />
        </div>
        <div>
          <label htmlFor="drill-people" className="label">{m.people}</label>
          <input id="drill-people" name="people" type="number" inputMode="numeric" min={1} max={5000} required className="field" />
        </div>
      </div>
      <fieldset>
        <legend className="label">{m.time}</legend>
        <div className="grid max-w-xs grid-cols-2 gap-3">
          <div>
            <label htmlFor="drill-min" className="text-[13px] text-muted">{m.minutesLabel}</label>
            <input id="drill-min" name="minutes" type="number" inputMode="numeric" min={0} max={599} className="field" />
          </div>
          <div>
            <label htmlFor="drill-sec" className="text-[13px] text-muted">{m.secondsLabel}</label>
            <input id="drill-sec" name="seconds" type="number" inputMode="numeric" min={0} max={59} className="field" />
          </div>
        </div>
      </fieldset>
      <div>
        <label htmlFor="drill-scenario" className="label">{m.scenario}</label>
        <input id="drill-scenario" name="scenario" maxLength={300} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.scenarioHelp}</p>
      </div>
      <fieldset className="flex flex-col">
        <legend className="label">{m.checks}</legend>
        {checks.map((c) => (
          <label key={c.key} className="flex min-h-12 items-center gap-3">
            <input type="checkbox" name="checks" value={c.key} className="size-5 shrink-0 accent-[var(--color-brand)]" />
            {c.label}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="drill-well" className="label">{m.wentWell}</label>
          <textarea id="drill-well" name="wentWell" rows={2} maxLength={2000} className="field" />
        </div>
        <div>
          <label htmlFor="drill-improve" className="label">{m.improve}</label>
          <textarea id="drill-improve" name="improve" rows={2} maxLength={2000} className="field" />
        </div>
      </div>
      <div>
        <label htmlFor="drill-action" className="label">{m.actionTitle}</label>
        <input id="drill-action" name="actionTitle" maxLength={200} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.actionHelp}</p>
      </div>
      <div className="max-w-xs">
        <label htmlFor="drill-next" className="label">{m.nextAt}</label>
        <input id="drill-next" name="nextAt" type="date" className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.nextAtHelp}</p>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.saveDrill}</button>
    </form>
  );
}
