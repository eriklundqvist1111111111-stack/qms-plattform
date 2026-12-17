"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { PhotoPicker } from "@/components/app/photo-picker";
import { GuardedField } from "@/components/guarded-field";
import { NameGuard } from "@/components/name-guard";
import { fmt } from "@/core/i18n";
import type { ReportMessages } from "@/modules/reports/messages";
import { MAX_PHOTOS, PHOTO_MAX_SIDE } from "@/modules/reports/rules";
import { FIX_LINK_DAYS } from "@/modules/reports/rules";
import { OTHER, SortPicker, type SortView } from "@/modules/reports/sort-picker";
import type { PrivacyWords } from "@/packs/privacy-for";
import { addReportAction, assessSerious, classifyReport, closeReport, dismissReport, followUpReport, investigateReport, createInApp, deleteReport, dropFixLink, fixReport, makeFixLink, markAvReported, reopenReport, saveSettings, setReference, setSubject, takeReport, toggleTodo, type FormState } from "./actions";

type Option = { id: string; name: string };
/** Det ett ärende kan gälla i en annan påslagen modul, t.ex. leverantörerna. */
export type SubjectGroup = { kind: string; label: string; none: string; items: Option[] };
const START: FormState = { error: null };

/**
 * Det ärendet gäller: ett enda val, eftersom ett ärende gäller en sak. Erbjuder en modul något heter fältet
 * som den (Leverantör). Erbjuder flera det står de i var sin grupp. `chosen` är "<nyckel>:<id>".
 */
function SubjectField({ m, groups, chosen, id }: { m: ReportMessages; groups: SubjectGroup[]; chosen: string; id: string }) {
  if (groups.length === 0) return null;
  const one = groups.length === 1 ? groups[0]! : null;
  const options = (g: SubjectGroup) => g.items.map((i) => <option key={i.id} value={`${g.kind}:${i.id}`}>{i.name}</option>);
  return (
    <div className="sm:max-w-xs">
      <label htmlFor={id} className="label">{one ? one.label : m.subjectField}</label>
      <select id={id} name="subject" defaultValue={chosen} className="field">
        <option value="">{one ? one.none : m.subjectNone}</option>
        {one ? options(one) : groups.map((g) => <optgroup key={g.kind} label={g.label}>{options(g)}</optgroup>)}
      </select>
    </div>
  );
}

/** Vad ärendet gäller i en annan modul, på ärendets sida. */
export function SubjectForm({ m, id, groups, chosen }: { m: ReportMessages; id: string; groups: SubjectGroup[]; chosen: string }) {
  const [state, action, pending] = useActionState(setSubject.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <p className="text-[13px] text-muted">{m.subjectHelp}</p>
      <SubjectField m={m} groups={groups} chosen={chosen} id="rep-subject-edit" />
      <Message state={state} />
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.subjectSave}</button>
    </form>
  );
}

/** Nivån Utökad: koppla ärendet till något i en annan modul, t.ex. en risk. Tomt val tar bort kopplingen. */
export function ReferenceForm({ m, id, kind, label, none, items, chosen }: { m: ReportMessages; id: string; kind: string; label: string; none: string; items: Option[]; chosen: string }) {
  const [state, action, pending] = useActionState(setReference.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <div className="max-w-xl">
        <label htmlFor={`rep-ref-${kind}`} className="label">{label}</label>
        <select id={`rep-ref-${kind}`} name="ref" defaultValue={chosen ? `${kind}:${chosen}` : ""} className="field">
          <option value="">{none}</option>
          {items.map((i) => <option key={i.id} value={`${kind}:${i.id}`}>{i.name}</option>)}
        </select>
      </div>
      <Message state={state} />
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.refSave}</button>
    </form>
  );
}

function Message({ state }: { state: FormState }) {
  return state.error ? <p role="alert" className="font-semibold text-danger">{state.error}</p> : null;
}

/** Ett ärende som läggs in i appen: vad, var och bilder. En kundreklamation har också kund och ordernummer. */
export function NewReportForm({ m, places, complaint, subjects = [], subject = "", privacy = null, reporter = "", sorts = [] }: { m: ReportMessages; places: Option[]; complaint: boolean; subjects?: SubjectGroup[]; subject?: string; privacy?: PrivacyWords | null; reporter?: string; sorts?: SortView[] }) {
  const [state, action, pending] = useActionState(createInApp, START);
  const [photos, setPhotos] = useState<Blob[]>([]);
  const [text, setText] = useState("");
  // Paketets sort. Från början "Något annat": en vanlig avvikelse.
  const [sort, setSort] = useState(OTHER);
  const noPhotos = sorts.find((x) => x.key === sort)?.photos === false;
  return (
    <form
      aria-busy={pending}
      className="flex flex-col gap-4"
      onSubmit={keepOnError((form) => {
        if (!noPhotos) photos.forEach((p, i) => form.append("photo", p, `bild-${i + 1}.jpg`));
        form.set("sort", sort === OTHER ? "" : sort);
        action(form);
      })}
    >
      {complaint && (
        <>
          <input type="hidden" name="kind" value="complaint" />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="rep-customer" className="label">{m.customer}</label>
              <input id="rep-customer" name="customer" required maxLength={200} autoComplete="off" className="field" />
            </div>
            <div>
              <label htmlFor="rep-order" className="label">{m.orderNo}</label>
              <input id="rep-order" name="orderNo" maxLength={100} autoComplete="off" className="field" />
            </div>
          </div>
          <p className="-mt-2 text-[13px] text-muted">{m.orderHelp}</p>
        </>
      )}
      {sorts.length > 0 && <div className="sm:max-w-md"><SortPicker label={m.sortLabel} other={m.sortOther} sorts={sorts} value={sort} onChange={setSort} /></div>}
      <div>
        <label htmlFor="rep-text" className="label">{complaint ? m.complaintText : m.text}</label>
        <textarea id="rep-text" name="text" value={text} onChange={(e) => setText(e.target.value)} required minLength={3} maxLength={2000} rows={4} className="field" />
        {!complaint && <p className="pt-1.5 text-[13px] text-muted">{[m.textHelp, privacy?.note].filter(Boolean).join(" ")}</p>}
        {/* Paketets spärr mot namn (i en förskola: barns namn). Den som rapporterar får stå med sitt namn. */}
        {privacy?.names && <NameGuard text={text} onReplace={setText} ignore={[reporter]} words={privacy.names} />}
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
      <SubjectField m={m} groups={subjects} chosen={subject} id="rep-subject" />
      {!noPhotos && <PhotoPicker photos={photos} onChange={setPhotos} max={MAX_PHOTOS} maxSide={PHOTO_MAX_SIDE} labels={{ title: m.photos, add: m.photoAdd, remove: m.photoRemove, max: fmt(m.photoMax, { n: MAX_PHOTOS }), errRead: m.errPhoto }} />}
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.createInApp}</button>
    </form>
  );
}

/** Ta hand om (ett nytt ärende) eller byt ansvarig (ett som pågår). */
/**
 * Nivån Utökad: klassa ärendet. `withResponsible`: på ett nytt ärende väljs den ansvariga samtidigt.
 * `current`: klassningen som gäller, när den ändras.
 */
export function ClassifyForm({ m, id, people, me, withResponsible, current, days }: {
  m: ReportMessages; id: string; people: Option[]; me: string; withResponsible: boolean;
  current: { eventType: string; severity: string }; days: Record<string, number>;
}) {
  const [state, action, pending] = useActionState(classifyReport.bind(null, id), START);
  const types: [string, string][] = [["deviation", m.typeDeviation], ["complaint", m.typeComplaint], ["observation", m.typeObservation], ["incident", m.typeIncident], ["serious_incident", m.typeSeriousIncident], ["accident", m.typeAccident], ["serious_accident", m.typeSeriousAccident]];
  const levels: [string, string][] = [["low", m.sevLow], ["medium", m.sevMedium], ["high", m.sevHigh], ["critical", m.sevCritical]];
  const changing = current.eventType !== "";
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="cls-type" className="label">{m.eventType}</label>
          <select id="cls-type" name="eventType" defaultValue={current.eventType} required className="field" aria-describedby="cls-type-help">
            <option value="" disabled>{m.choose}</option>
            {types.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="cls-sev" className="label">{m.severity}</label>
          <select id="cls-sev" name="severity" defaultValue={current.severity} required className="field" aria-describedby="cls-sev-help">
            <option value="" disabled>{m.choose}</option>
            {levels.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {withResponsible && (
          <div>
            <label htmlFor="cls-who" className="label">{m.responsible}</label>
            <select id="cls-who" name="responsibleId" defaultValue={me} className="field">
              {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        )}
      </div>
      <p id="cls-type-help" className="max-w-[75ch] text-sm text-muted">{m.typeHelp}</p>
      <p id="cls-sev-help" className="max-w-[75ch] text-sm text-muted">{fmt(m.sevHelp, days)}</p>
      <div><button type="submit" disabled={pending} className={changing ? "btn-secondary" : "btn-primary"}>{changing ? m.reclassifySave : m.classify}</button></div>
      <Message state={state} />
    </form>
  );
}

/**
 * Nivån Utökad: utredningen. "Varför?" frågas en gång i taget, upp till fem gånger, och det sista svaret är
 * grundorsaken. `withFix`: ärendet åtgärdas samtidigt och lämnas till uppföljning. Annars sparas bara utredningen.
 */
export function InvestigateForm({ m, id, whys, causeCategory, fix, withFix, max, privacy = null }: {
  m: ReportMessages; id: string; whys: string[]; causeCategory: string; fix: string; withFix: boolean; max: number; privacy?: PrivacyWords | null;
}) {
  const [state, action, pending] = useActionState((withFix ? fixReport : investigateReport).bind(null, id), START);
  // Så många frågor som visas: de som redan är besvarade, och minst en.
  const [shown, setShown] = useState(Math.max(1, whys.length));
  const categories: [string, string][] = [["knowledge", m.catKnowledge], ["routine", m.catRoutine], ["equipment", m.catEquipment], ["organisation", m.catOrganisation], ["environment", m.catEnvironment], ["external", m.catExternal], ["other", m.catOther]];
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <ol className="flex flex-col gap-3">
        {Array.from({ length: shown }, (_, i) => (
          <li key={i}>
            <label htmlFor={`why-${i}`} className="label">{i === 0 ? m.whyFirst : fmt(m.whyNext, { n: i + 1 })}</label>
            <GuardedField id={`why-${i}`} name="why" initial={whys[i] ?? ""} required={i === 0} max={500} rows={2} names={privacy?.names} />
          </li>
        ))}
      </ol>
      {shown < max && <div><button type="button" onClick={() => setShown(shown + 1)} className="btn-text">+ {m.whyAdd}</button></div>}
      <div className="max-w-md">
        <label htmlFor="inv-category" className="label">{m.causeCategory}</label>
        <select id="inv-category" name="causeCategory" defaultValue={causeCategory} required className="field">
          <option value="" disabled>{m.choose}</option>
          {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {withFix && (
        <div>
          <label htmlFor="inv-fix" className="label">{m.fix}</label>
          <GuardedField id="inv-fix" name="fix" initial={fix} required max={2000} rows={2} names={privacy?.names} />
        </div>
      )}
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{withFix ? m.toFollowUp : m.saveInvestigation}</button>
    </form>
  );
}

/** Nivån Utökad: uppföljningen. Fungerade åtgärden? Nej skickar ärendet tillbaka till utredning. */
export function FollowUpForm({ m, id, privacy = null }: { m: ReportMessages; id: string; privacy?: PrivacyWords | null }) {
  const [state, action, pending] = useActionState(followUpReport.bind(null, id), START);
  const [worked, setWorked] = useState("");
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-1">
        <legend className="label">{m.followUpQuestion}</legend>
        {([["yes", m.followUpYes], ["no", m.followUpNo]] as const).map(([value, label]) => (
          <label key={value} className="flex min-h-12 items-center gap-3 font-semibold">
            <input type="radio" name="worked" value={value} required checked={worked === value} onChange={() => setWorked(value)} className="size-5 shrink-0 accent-[var(--color-brand)]" />
            {label}
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor="follow-note" className="label">{worked === "no" ? m.followUpNoteNo : m.followUpNote}</label>
        <GuardedField id="follow-note" name="note" required={worked === "no"} max={2000} rows={2} names={privacy?.names} />
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.followUpSave}</button>
    </form>
  );
}

/** Nivån Utökad: avfärda något som inte var en avvikelse. */
export function DismissForm({ m, id }: { m: ReportMessages; id: string }) {
  const [state, action, pending] = useActionState(dismissReport.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <p className="max-w-[75ch] text-sm text-muted">{m.dismissHelp}</p>
      <div className="max-w-xl">
        <label htmlFor="dismiss-reason" className="label">{m.dismissReason}</label>
        <input id="dismiss-reason" name="reason" type="text" maxLength={500} required className="field" />
      </div>
      <div><button type="submit" disabled={pending} className="btn-secondary">{m.dismiss}</button></div>
      <Message state={state} />
    </form>
  );
}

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
export function FixForm({ m, id, cause, fix, privacy = null }: { m: ReportMessages; id: string; cause: string; fix: string; privacy?: PrivacyWords | null }) {
  const [state, action, pending] = useActionState(fixReport.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <div>
        <label htmlFor="fix-cause" className="label">{m.cause}</label>
        <GuardedField id="fix-cause" name="cause" initial={cause} required max={2000} rows={2} names={privacy?.names} />
        <p className="pt-1.5 text-[13px] text-muted">{m.causeHelp}</p>
      </div>
      <div>
        <label htmlFor="fix-what" className="label">{m.fix}</label>
        <GuardedField id="fix-what" name="fix" initial={fix} required max={2000} rows={2} names={privacy?.names} />
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.markFixed}</button>
    </form>
  );
}

/** Kontrollera och stäng. Saknas grundorsaken (när någon åtgärdade via en länk) skrivs den här. */
export function CloseForm({ m, id, needsCause, privacy = null }: { m: ReportMessages; id: string; needsCause: boolean; privacy?: PrivacyWords | null }) {
  const [state, action, pending] = useActionState(closeReport.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      {needsCause && (
        <div>
          <label htmlFor="close-cause" className="label">{m.cause}</label>
          <GuardedField id="close-cause" name="cause" required max={2000} rows={2} names={privacy?.names} />
          <p className="pt-1.5 text-[13px] text-muted">{m.causeHelp}</p>
        </div>
      )}
      <div>
        <label htmlFor="close-note" className="label">{m.verifyNote}</label>
        <GuardedField id="close-note" name="verifyNote" max={2000} rows={2} names={privacy?.names} />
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
export function ActionForm({ m, id, people, privacy = null }: { m: ReportMessages; id: string; people: Option[]; privacy?: PrivacyWords | null }) {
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
        <GuardedField id="act-title" name="title" required max={200} names={privacy?.names} />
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

/** Engångslänken till den som åtgärdar: skapa (länken visas en gång) eller ta bort. */
export function FixLinkForm({ m, id, until }: { m: ReportMessages; id: string; until: string | null }) {
  const [state, action, pending] = useActionState(makeFixLink.bind(null, id), {});
  const [removing, start] = useTransition();
  return (
    <div className="flex flex-col gap-3 pb-4">
      <p className="text-sm text-muted">{fmt(m.linkHelp, { days: FIX_LINK_DAYS })}</p>
      {until && !state.link && <p className="text-sm font-semibold">{fmt(m.linkActive, { date: until })}</p>}
      <form action={action} aria-busy={pending || removing} className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <button type="submit" disabled={pending} className="btn-secondary">{m.linkCreate}</button>
        {(until || state.link) && (
          <button type="button" disabled={removing} onClick={() => start(() => dropFixLink(id))} className="min-h-12 text-sm font-semibold text-danger underline">{m.linkRemove}</button>
        )}
      </form>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.link && (
        <div className="flex flex-col gap-2 rounded-xl bg-info-bg p-3">
          <p className="text-sm font-semibold text-info">{m.linkShown}</p>
          <input readOnly value={state.link} aria-label={m.linkLabel} className="field id" onFocus={(e) => e.currentTarget.select()} />
        </div>
      )}
    </div>
  );
}

export function SettingsForm({ m, verifyByOther, followUpDays = null }: { m: ReportMessages; verifyByOther: boolean; followUpDays?: number | null }) {
  const [state, action, pending] = useActionState(saveSettings, START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <label className="flex min-h-12 items-start gap-3 font-semibold">
        <input type="checkbox" name="verifyByOther" value="1" defaultChecked={verifyByOther} className="mt-1 size-5 shrink-0 accent-[var(--color-brand)]" />
        <span className="flex flex-col gap-1">
          {m.verifyByOther}
          <small className="max-w-[62ch] text-sm font-normal text-muted">{m.verifyByOtherHelp}</small>
        </span>
      </label>
      {/* Bara med nivån Utökad. */}
      {followUpDays !== null && (
        <div className="max-w-xs">
          <label htmlFor="set-follow" className="label">{m.followUpDaysLabel}</label>
          <input id="set-follow" name="followUpDays" type="number" min={1} max={180} defaultValue={followUpDays} required className="field" aria-describedby="set-follow-help" />
          <p id="set-follow-help" className="pt-1.5 text-[13px] text-muted">{m.followUpDaysHelp}</p>
        </div>
      )}
      <Message state={state} />
      {state.done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.saveSettings}</button>
    </form>
  );
}

/** Arbetsmiljöverket: bedömningen. Två knappar när den inte är gjord, annars en länk för att göra om den. */
export function SeriousButtons({ m, id, assessed }: { m: ReportMessages; id: string; assessed: boolean }) {
  const [pending, start] = useTransition();
  if (assessed) return <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => assessSerious(id, null))} className="btn-text self-start text-sm">{m.avChange}</button>;
  return (
    <div className="flex flex-wrap gap-2" aria-busy={pending}>
      <button type="button" disabled={pending} onClick={() => start(() => assessSerious(id, true))} className="btn-secondary">{m.avYes}</button>
      <button type="button" disabled={pending} onClick={() => start(() => assessSerious(id, false))} className="btn-secondary">{m.avNo}</button>
    </div>
  );
}

/** Arbetsmiljöverket: dagen då det anmäldes, och deras ärendenummer. */
export function AvReportForm({ m, id, today }: { m: ReportMessages; id: string; today: string }) {
  const [state, action, pending] = useActionState(markAvReported.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="av-date" className="label">{m.avReportedAt}</label>
          <input id="av-date" name="reportedAt" type="date" defaultValue={today} max={today} required className="field" />
        </div>
        <div>
          <label htmlFor="av-ref" className="label">{m.avReference}</label>
          <input id="av-ref" name="reference" maxLength={60} className="field" />
        </div>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.avMark}</button>
    </form>
  );
}

/** Att göra på ärendets sida: sortens punkter, som bockas av allt eftersom. Varje bock sparas direkt. */
export function TodoList({ id, items, done, canEdit }: { id: string; items: { key: string; label: string; hint: string }[]; done: string[]; canEdit: boolean }) {
  const [pending, start] = useTransition();
  // Bocken syns direkt, och rättas efter servern när sidan har lästs om.
  const [ticked, setTicked] = useState(done);
  useEffect(() => setTicked(done), [done]);
  return (
    <ul aria-busy={pending} className="flex flex-col">
      {items.map((t) => (
        <li key={t.key} className="flex flex-col py-1">
          <label className="flex min-h-12 cursor-pointer items-center gap-3">
            <input
              type="checkbox" checked={ticked.includes(t.key)} disabled={!canEdit} aria-describedby={t.hint ? `todo-${t.key}-hint` : undefined}
              onChange={(e) => {
                const on = e.target.checked;
                setTicked((d) => (on ? [...d, t.key] : d.filter((k) => k !== t.key)));
                start(() => toggleTodo(id, t.key, on));
              }}
              className="size-5 shrink-0 accent-[var(--color-brand)]"
            />
            <span className="font-semibold">{t.label}</span>
          </label>
          {t.hint && <p id={`todo-${t.key}-hint`} className="pb-1 pl-8 text-sm text-muted">{t.hint}</p>}
        </li>
      ))}
    </ul>
  );
}
