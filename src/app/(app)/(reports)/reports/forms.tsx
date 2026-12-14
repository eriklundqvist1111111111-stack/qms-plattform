"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { PhotoPicker } from "@/components/app/photo-picker";
import { fmt } from "@/core/i18n";
import type { ReportMessages } from "@/modules/reports/messages";
import { MAX_PHOTOS, PHOTO_MAX_SIDE } from "@/modules/reports/rules";
import { addReportAction, closeReport, createInApp, deleteReport, fixReport, reopenReport, takeReport, type FormState } from "./actions";

type Option = { id: string; name: string };
const START: FormState = { error: null };

function Message({ state }: { state: FormState }) {
  return state.error ? <p role="alert" className="font-semibold text-danger">{state.error}</p> : null;
}

/** Ett ärende som läggs in i appen: vad, var och bilder. */
export function NewReportForm({ m, places }: { m: ReportMessages; places: Option[] }) {
  const [state, action, pending] = useActionState(createInApp, START);
  const [photos, setPhotos] = useState<Blob[]>([]);
  return (
    <form
      aria-busy={pending}
      className="flex flex-col gap-4"
      onSubmit={keepOnError((form) => {
        photos.forEach((p, i) => form.append("photo", p, `bild-${i + 1}.jpg`));
        action(form);
      })}
    >
      <div>
        <label htmlFor="rep-text" className="label">{m.text}</label>
        <textarea id="rep-text" name="text" required minLength={3} maxLength={2000} rows={4} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.textHelp}</p>
      </div>
      {places.length > 0 && (
        <div className="sm:max-w-xs">
          <label htmlFor="rep-place" className="label">{m.place}</label>
          <select id="rep-place" name="placeId" defaultValue="" className="field">
            <option value="">{m.noPlace}</option>
            {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      )}
      <PhotoPicker photos={photos} onChange={setPhotos} max={MAX_PHOTOS} maxSide={PHOTO_MAX_SIDE} labels={{ title: m.photos, add: m.photoAdd, remove: m.photoRemove, max: fmt(m.photoMax, { n: MAX_PHOTOS }), errRead: m.errPhoto }} />
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.createInApp}</button>
    </form>
  );
}

/** Ta hand om (ett nytt ärende) eller byt ansvarig (ett som pågår). */
export function TakeForm({ m, id, people, me, current }: { m: ReportMessages; id: string; people: Option[]; me: string; current: string | null }) {
  const [state, action, pending] = useActionState(takeReport.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-48 sm:max-w-xs">
          <label htmlFor="take-who" className="label">{m.responsible}</label>
          <select id="take-who" name="responsibleId" defaultValue={current ?? me} className="field">
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <button type="submit" disabled={pending} className={current ? "btn-secondary" : "btn-primary"}>{current ? m.changeResponsible : m.take}</button>
      </div>
      <Message state={state} />
    </form>
  );
}

/** Åtgärdat: varför det hände och vad som gjordes. */
export function FixForm({ m, id, cause, fix }: { m: ReportMessages; id: string; cause: string; fix: string }) {
  const [state, action, pending] = useActionState(fixReport.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <div>
        <label htmlFor="fix-cause" className="label">{m.cause}</label>
        <textarea id="fix-cause" name="cause" defaultValue={cause} required maxLength={2000} rows={2} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.causeHelp}</p>
      </div>
      <div>
        <label htmlFor="fix-what" className="label">{m.fix}</label>
        <textarea id="fix-what" name="fix" defaultValue={fix} required maxLength={2000} rows={2} className="field" />
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.markFixed}</button>
    </form>
  );
}

/** Kontrollera och stäng. */
export function CloseForm({ m, id }: { m: ReportMessages; id: string }) {
  const [state, action, pending] = useActionState(closeReport.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <div>
        <label htmlFor="close-note" className="label">{m.verifyNote}</label>
        <textarea id="close-note" name="verifyNote" maxLength={2000} rows={2} className="field" />
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.close}</button>
    </form>
  );
}

export function ReopenButton({ m, id }: { m: ReportMessages; id: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-1">
      <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(async () => setError(await reopenReport(id)))} className="btn-text self-start text-sm">{m.reopen}</button>
      <p className="text-[13px] text-muted">{m.reopenHelp}</p>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
    </div>
  );
}

/** En åtgärd i handlingsplanen, kopplad till ärendet. */
export function ActionForm({ m, id, people }: { m: ReportMessages; id: string; people: Option[] }) {
  const [state, action, pending] = useActionState(addReportAction.bind(null, id), START);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) {
      ref.current?.reset();
      ref.current?.closest("details")?.removeAttribute("open");
    }
  }, [state.done]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <div>
        <label htmlFor="act-title" className="label">{m.actionWhat}</label>
        <input id="act-title" name="title" required maxLength={200} className="field" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="act-who" className="label">{m.responsible}</label>
          <select id="act-who" name="responsibleId" defaultValue="" className="field">
            <option value="">{m.noResponsible}</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="act-due" className="label">{m.actionDue}</label>
          <input id="act-due" name="dueDate" type="date" className="field" />
        </div>
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.actionSave}</button>
    </form>
  );
}

export function DeleteForm({ m, id }: { m: ReportMessages; id: string }) {
  const [state, action, pending] = useActionState(deleteReport.bind(null, id), START);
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
