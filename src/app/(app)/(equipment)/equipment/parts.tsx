"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { upload } from "@vercel/blob/client";
import { FieldError } from "@/components/app/field-error";
import { keepOnError } from "@/components/app/keep-on-error";
import { fileProblem, safeFileName } from "@/core/file-rules";
import { fmt } from "@/core/i18n";
import type { EquipmentMessages } from "@/modules/equipment/messages";
import { EVERY_MAX, type Every } from "@/modules/equipment/rules";
import { addEquipment, attachRecordFile, checkActive, createCheck, createRecord, deleteRecord, editCheck, editEquipment, equipmentActive, removeRecordFile, turnOnUpload, type FormState } from "./actions";

const START: FormState = { error: null };
type M = EquipmentMessages;
type Option = { id: string; name: string };

/** Fälten som visar sitt eget fel. */
const FIELDS = new Set(["actionTitle", "doneAt", "lastAt", "location", "maker", "model", "months", "name", "nextAt", "note", "serial", "tag"]);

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

export type EquipmentFields = { id: string; name: string; tag: string; placeId: string; ownerId: string; note: string; maker: string; model: string; serial: string };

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
      <div className="grid gap-3 sm:grid-cols-3">
        {([["maker", m.maker, equipment?.maker], ["model", m.model, equipment?.model], ["serial", m.serial, equipment?.serial]] as const).map(([field, text, value]) => (
          <div key={field}>
            <label htmlFor={`${id}-${field}`} className="label">{text}</label>
            <input id={`${id}-${field}`} name={field} defaultValue={value} maxLength={80} autoComplete="off" className="field" />
            <FieldError state={state} name={field} id={`${id}-${field}`} />
          </div>
        ))}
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
export function CheckForm({ m, equipmentId, today, suggestions = [], check }: { m: M; equipmentId: string; today: string; suggestions?: Suggestion[]; check?: { id: string; name: string; months: number; every: Every; blocks: boolean } }) {
  const [state, action, pending] = useActionState(check ? editCheck.bind(null, check.id) : createCheck.bind(null, equipmentId), START);
  const [name, setName] = useState(check?.name ?? "");
  const [blocks, setBlocks] = useState(check?.blocks ?? false);
  const [every, setEvery] = useState<Every>(check?.every ?? "month");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done && !check) {
      ref.current?.reset();
      setName("");
      setBlocks(false);
      setEvery("month");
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
          <div className="flex gap-2">
            <input id={`${id}-months`} name="months" type="number" inputMode="numeric" min={1} max={EVERY_MAX[every]} defaultValue={check?.months} required className="field min-w-0 flex-1" />
            <select id={`${id}-every`} name="every" aria-label={m.everyUnit} value={every} onChange={(e) => setEvery(e.target.value as Every)} className="field w-auto">
              <option value="day">{m.unitDay}</option>
              <option value="week">{m.unitWeek}</option>
              <option value="month">{m.unitMonth}</option>
            </select>
          </div>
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
export function RecordForm({ m, checkId, today, files }: { m: M; checkId: string; today: string; files?: Files }) {
  const [state, action, pending] = useActionState(createRecord.bind(null, checkId), START);
  const [result, setResult] = useState("ok");
  const [percent, setPercent] = useState<number | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!state.done) return;
    const done = () => {
      ref.current?.reset();
      setResult("ok");
    };
    // Tillfället är sparat: nu laddas filen upp och kopplas till det.
    const file = fileInput.current?.files?.[0];
    if (!file || !files || !state.id) return done();
    let live = true;
    void sendFile(m, files, state.id, file, (n) => live && setPercent(n)).then((err) => {
      if (!live) return;
      setPercent(null);
      setFileError(err ? `${m.fileSavedNot} ${err}` : null);
      done();
    });
    return () => {
      live = false;
    };
  }, [state.done, state.id, files, m]);
  const busy = pending || percent !== null;
  const id = `rec-${checkId}`;
  const failed = result === "failed";
  return (
    <form
      ref={ref}
      onSubmit={(e) => {
        // Filen kontrolleras innan tillfället sparas, så att inget sparas med en fil som inte tas emot.
        const file = fileInput.current?.files?.[0];
        const problem = file ? fileProblem(safeFileName(file.name), file.size) : null;
        if (problem) {
          e.preventDefault();
          return setFileError(problem === "type" ? m.errUploadType : problem === "size" ? m.errUploadSize : m.errFileEmpty);
        }
        setFileError(null);
        keepOnError(action)(e);
      }}
      aria-busy={busy}
      className="flex flex-col gap-3 pb-4"
    >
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
      {files && (
        <div>
          <label htmlFor={`${id}-file`} className="label">{m.fileChoose}</label>
          <input ref={fileInput} id={`${id}-file`} type="file" disabled={busy} accept={ACCEPT} aria-describedby={`${id}-file-help`} className={FILE_FIELD} />
          <p id={`${id}-file-help`} className="pt-1.5 text-[13px] text-muted">{m.fileHelp}</p>
        </div>
      )}
      {fileError && <p role="alert" className="font-semibold text-danger">{fileError}</p>}
      <Result state={state} pending={busy} saved={m.saved} />
      <button type="submit" disabled={busy} className="btn-primary self-start">{percent !== null ? fmt(m.fileUploading, { n: percent }) : m.saveRecord}</button>
    </form>
  );
}

/** Det som behövs för att ladda upp: början på platsen i lagringen (enheten), och var filerna ligger. */
export type Files = { prefix: string; store: "blob" | "local" };

const ACCEPT = ".pdf,.docx,.xlsx,.pptx,.odt,.txt,.png,.jpg,.jpeg";
const FILE_FIELD = "field py-2.5 file:mr-3 file:rounded-full file:border-0 file:bg-brand-soft file:px-4 file:py-2 file:font-semibold file:text-brand-deep";

/**
 * Laddar upp en fil till ett tillfälle och kopplar den till det. Svarar med en feltext, eller null. Servern
 * kontrollerar platsen, sorten, storleken och innehållet: det som görs här är bara för att säga till tidigt.
 */
async function sendFile(m: M, files: Files, recordId: string, file: File, progress: (percent: number) => void): Promise<string | null> {
  const name = safeFileName(file.name);
  const problem = fileProblem(name, file.size);
  if (problem) return problem === "type" ? m.errUploadType : problem === "size" ? m.errUploadSize : m.errFileEmpty;
  progress(0);
  // En slumpad del i platsen, så att den inte går att gissa.
  const random = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  const pathname = `${files.prefix}${recordId}/${random}/${name}`;
  try {
    if (files.store === "blob") {
      await upload(pathname, file, { access: "private", handleUploadUrl: "/api/equipment/upload", clientPayload: recordId, multipart: file.size > 8 * 1024 * 1024, onUploadProgress: (p) => progress(Math.round(p.percentage)) });
    } else {
      const form = new FormData();
      form.set("recordId", recordId);
      form.set("pathname", pathname);
      form.set("file", file);
      if (!(await fetch("/api/equipment/upload-local", { method: "POST", body: form })).ok) throw new Error("upload");
    }
  } catch {
    return m.errFileUpload;
  }
  return attachRecordFile(recordId, pathname, name).catch(() => m.errFileUpload);
}

/** Bifogar en fil till ett tillfälle som redan är sparat. */
export function RecordFileUpload({ m, recordId, files }: { m: M; recordId: string; files: Files }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const busy = percent !== null;
  async function send() {
    const file = input.current?.files?.[0];
    if (!file) return setError(m.fileChoose);
    setError(null);
    const err = await sendFile(m, files, recordId, file, setPercent);
    setPercent(null);
    setError(err);
  }
  const id = `file-${recordId}`;
  return (
    <div aria-busy={busy} className="flex flex-col gap-2 pb-3">
      <label htmlFor={id} className="label">{m.fileChoose}</label>
      <input ref={input} id={id} type="file" disabled={busy} accept={ACCEPT} className={FILE_FIELD} />
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <button type="button" disabled={busy} onClick={send} className="btn-secondary self-start">{percent !== null ? fmt(m.fileUploading, { n: percent }) : m.fileUpload}</button>
    </div>
  );
}

/** Tar bort filen från ett tillfälle, efter en fråga. */
export function RemoveRecordFile({ m, id }: { m: M; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-busy={pending} className="min-h-12 self-start text-left text-sm font-semibold text-danger underline" onClick={() => { if (window.confirm(m.fileConfirmRemove)) start(() => removeRecordFile(id)); }}>
      {m.fileRemove}
    </button>
  );
}

/** Slår på uppladdning av filer för företaget. */
export function UploadOnButton({ m }: { m: M }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(async () => setError(await turnOnUpload()))} className="btn-secondary self-start">{m.uploadTurnOn}</button>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
    </div>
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
