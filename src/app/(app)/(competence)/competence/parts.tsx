"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { fmt } from "@/core/i18n";
import type { CompetenceMessages } from "@/modules/competence/messages";
import { addRecord, addSkill, addStaff, deleteRecord, editSkill, editStaff, deleteIntroRun, introPoint, introQr, skillActive, staffActive, type FormState } from "./actions";

const START: FormState = { error: null };
type M = CompetenceMessages;
type Option = { id: string; name: string };

const CHECK = "size-5 shrink-0 accent-[var(--color-brand)]";

function Result({ state, pending, saved }: { state: FormState; pending: boolean; saved: string }) {
  return (
    <>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{saved}</p>}
    </>
  );
}

/** En person: namn, roll och (frivilligt) inloggningen som påminnelserna går till. Ny person när `staff` saknas. */
export function StaffForm({ m, users, staff }: { m: M; users: Option[]; staff?: { id: string; name: string; title: string; userId: string } }) {
  const [state, action, pending] = useActionState(staff ? editStaff.bind(null, staff.id) : addStaff, START);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done && !staff) ref.current?.reset();
  }, [state.done, staff]);
  const id = staff ? "edit-staff" : "new-staff";
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className="label">{m.staffName}</label>
          <input id={`${id}-name`} name="name" defaultValue={staff?.name} required minLength={2} maxLength={100} autoComplete="off" className="field" />
        </div>
        <div>
          <label htmlFor={`${id}-title`} className="label">{m.staffTitle}</label>
          <input id={`${id}-title`} name="title" defaultValue={staff?.title} maxLength={100} className="field" />
          <p className="pt-1.5 text-[13px] text-muted">{m.staffTitleHelp}</p>
        </div>
      </div>
      <div className="max-w-md">
        <label htmlFor={`${id}-user`} className="label">{m.staffUser}</label>
        <select id={`${id}-user`} name="userId" defaultValue={staff?.userId ?? ""} className="field">
          <option value="">{m.noUser}</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <p className="pt-1.5 text-[13px] text-muted">{m.staffUserHelp}</p>
      </div>
      <Result state={state} pending={pending} saved={m.saved} />
      <button type="submit" disabled={pending} className={`${staff ? "btn-secondary" : "btn-primary"} self-start`}>{staff ? m.save : m.createStaff}</button>
    </form>
  );
}

export type Suggestion = { key: string; name: string; months: number | null; forAll: boolean };

/** En kompetens: namn, giltighetstid och om alla ska ha den. Förslagen fyller i fälten; allt går att ändra. */
export function SkillForm({ m, suggestions = [], skill }: { m: M; suggestions?: Suggestion[]; skill?: { id: string; name: string; validMonths: number | null; forAll: boolean } }) {
  const [state, action, pending] = useActionState(skill ? editSkill.bind(null, skill.id) : addSkill, START);
  const [name, setName] = useState(skill?.name ?? "");
  const [months, setMonths] = useState(skill?.validMonths ? String(skill.validMonths) : "");
  const [forAll, setForAll] = useState(skill?.forAll ?? false);
  useEffect(() => {
    if (state.done && !skill) {
      setName("");
      setMonths("");
      setForAll(false);
    }
  }, [state.done, skill]);
  const id = skill ? `skill-${skill.id}` : "new-skill";
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      {suggestions.length > 0 && (
        <fieldset>
          <legend className="label">{m.suggestions}</legend>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  setName(s.name);
                  setMonths(s.months ? String(s.months) : "");
                  setForAll(s.forAll);
                }}
                className="min-h-12 rounded-full border border-line bg-card px-4 text-sm font-semibold text-ink hover:border-brand"
              >
                {s.name}
              </button>
            ))}
          </div>
          <p className="pt-1.5 text-[13px] text-muted">{m.suggestionsHelp}</p>
        </fieldset>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className="label">{m.skillName}</label>
          <input id={`${id}-name`} name="name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} autoComplete="off" className="field" />
          {!skill && <p className="pt-1.5 text-[13px] text-muted">{m.skillNameHelp}</p>}
        </div>
        <div>
          <label htmlFor={`${id}-months`} className="label">{m.validMonths}</label>
          <input id={`${id}-months`} name="validMonths" type="number" inputMode="numeric" min={1} max={120} value={months} onChange={(e) => setMonths(e.target.value)} className="field" />
          <p className="pt-1.5 text-[13px] text-muted">{skill ? m.validMonthsEditHelp : m.validMonthsHelp}</p>
        </div>
      </div>
      <div>
        <label className="flex min-h-12 items-center gap-3">
          <input id={`${id}-all`} type="checkbox" name="forAll" value="1" checked={forAll} onChange={(e) => setForAll(e.target.checked)} className={CHECK} />
          {m.forAll}
        </label>
        <p className="text-[13px] text-muted">{m.forAllHelp}</p>
      </div>
      <Result state={state} pending={pending} saved={m.saved} />
      <button type="submit" disabled={pending} className={`${skill ? "btn-secondary" : "btn-primary"} self-start`}>{skill ? m.save : m.createSkill}</button>
    </form>
  );
}

/** En kurs eller ett intyg för en eller flera personer. Slutdatumet räknas ut om det lämnas tomt. */
export function RecordForm({ m, skills, staff, today, skillId, staffId }: { m: M; skills: { id: string; name: string; validMonths: number | null }[]; staff: (Option & { title: string })[]; today: string; skillId: string; staffId: string }) {
  const [state, action, pending] = useActionState(addRecord, START);
  const [skill, setSkill] = useState(skillId);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) ref.current?.reset();
  }, [state.done]);
  const chosen = skills.find((s) => s.id === skill);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="rec-skill" className="label">{m.recordSkill}</label>
          <select id="rec-skill" name="skillId" value={skill} onChange={(e) => setSkill(e.target.value)} required className="field">
            <option value="">{m.chooseSkill}</option>
            {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {chosen && <p className="pt-1.5 text-[13px] text-muted">{chosen.validMonths ? fmt(m.validFor, { n: chosen.validMonths }) : m.validOpen}</p>}
        </div>
        <div>
          <label htmlFor="rec-taken" className="label">{m.takenAt}</label>
          <input id="rec-taken" name="takenAt" type="date" defaultValue={today} max={today} required className="field" />
        </div>
        <div>
          <label htmlFor="rec-expires" className="label">{m.expiresAt}</label>
          <input id="rec-expires" name="expiresAt" type="date" className="field" />
          <p className="pt-1.5 text-[13px] text-muted">{m.expiresAtHelp}</p>
        </div>
        <div>
          <label htmlFor="rec-note" className="label">{m.recordNote}</label>
          <input id="rec-note" name="note" maxLength={300} className="field" />
          <p className="pt-1.5 text-[13px] text-muted">{m.recordNoteHelp}</p>
        </div>
      </div>
      <fieldset className="flex flex-col">
        <legend className="label">{m.recordStaff}</legend>
        <div className="grid gap-x-6 sm:grid-cols-2">
          {staff.map((s) => (
            <label key={s.id} className="flex min-h-12 items-center gap-3">
              <input type="checkbox" name="staffIds" value={s.id} defaultChecked={s.id === staffId} className={CHECK} />
              <span>{s.name}{s.title && <span className="text-sm text-muted"> · {s.title}</span>}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Result state={state} pending={pending} saved={state.n && state.n > 1 ? fmt(m.recordSaved, { n: state.n }) : m.recordSavedOne} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.saveRecord}</button>
    </form>
  );
}

/** Introduktionens punkter som kryssrutor. Den som bara läser ser dem utan att kunna ändra. */
export function IntroList({ staffId, points, done, canEdit }: { staffId: string; points: { key: string; text: string }[]; done: string[]; canEdit: boolean }) {
  const [pending, start] = useTransition();
  const [set, setSet] = useState(() => new Set(done));
  return (
    <ul aria-busy={pending} className="flex flex-col">
      {points.map((p) => (
        <li key={p.key}>
          <label className="flex min-h-12 items-center gap-3 py-2 leading-snug">
            <input
              type="checkbox"
              checked={set.has(p.key)}
              disabled={!canEdit || pending}
              onChange={(e) => {
                const on = e.target.checked;
                setSet((prev) => {
                  const next = new Set(prev);
                  if (on) next.add(p.key);
                  else next.delete(p.key);
                  return next;
                });
                start(() => introPoint(staffId, p.key, on));
              }}
              className={CHECK}
            />
            {p.text}
          </label>
        </li>
      ))}
    </ul>
  );
}

/** Har slutat / arbetar här igen. */
export function StaffActiveButton({ id, active, label }: { id: string; active: boolean; label: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => staffActive(id, active))} className="btn-secondary self-start">{label}</button>;
}

/** Stänger av en kompetens, eller sätter på den igen. */
export function SkillActiveButton({ id, active, label }: { id: string; active: boolean; label: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => skillActive(id, active))} className="min-h-12 self-start text-sm font-semibold text-brand-text underline">{label}</button>;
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

/** Slår på eller av introduktionen via platsernas QR-koder. */
export function IntroQrSwitch({ m, on }: { m: M; on: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => introQr(!on))} className={`${on ? "btn-secondary" : "btn-primary"} self-start`}>
      {on ? m.qrTurnOff : m.qrTurnOn}
    </button>
  );
}

/** Tar bort en rad bland dem som har gått igenom introduktionen via QR-koden, efter en fråga. */
export function RemoveIntroRun({ m, id, name }: { m: M; id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className="btn-text" onClick={() => { if (window.confirm(m.qrConfirmRemove)) start(() => deleteIntroRun(id)); }}>
      {fmt(m.qrRemove, { name })}
    </button>
  );
}
