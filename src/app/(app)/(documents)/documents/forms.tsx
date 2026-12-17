"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { addMonths, isIsoDate } from "@/core/dates";
import { fmt } from "@/core/i18n";
import type { DocMessages } from "@/modules/documents/messages";
import { monthsLabel, VALIDITY_MONTHS } from "@/modules/documents/rules";
import { addName, addVersion, correctVersion, createDocument, deleteDocument, removeName, renameName, updateDocument, type FormState } from "./actions";

type Option = { id: string; name: string };
type Common = { save: string; cancel: string; add: string; remove: string; saved: string };
const START: FormState = { error: null };

function Message({ state, saved }: { state: FormState; saved?: string }) {
  if (state.error) return <p role="alert" className="font-semibold text-danger">{state.error}</p>;
  return state.done && saved ? <p role="status" className="font-semibold text-ok">{saved}</p> : null;
}

/** Fälten om dokumentet: ID, titel, område, typ, ägare och var filen finns. */
function DocumentFields({ m, areas, types, people, doc, external }: { m: DocMessages; areas: Option[]; types: Option[]; people: Option[]; doc?: { code: string; title: string; areaId: string; typeId: string; ownerId: string | null; location: string; issuer?: string }; external?: { on: boolean; set: (on: boolean) => void } }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          <label htmlFor="doc-code" className="label">{m.code}</label>
          <input id="doc-code" name="code" defaultValue={doc?.code} required maxLength={40} autoCapitalize="characters" className="field uppercase" />
        </div>
        <div>
          <label htmlFor="doc-title" className="label">{m.docTitle}</label>
          <input id="doc-title" name="title" defaultValue={doc?.title} required maxLength={200} className="field" />
        </div>
      </div>
      <p className="-mt-1 text-[13px] text-muted">{m.codeHelp}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="doc-area" className="label">{m.area}</label>
          <select id="doc-area" name="areaId" defaultValue={doc?.areaId ?? areas[0]?.id} required className="field">
            {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="doc-type" className="label">{m.type}</label>
          <select id="doc-type" name="typeId" defaultValue={doc?.typeId ?? types[0]?.id} required className="field">
            {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="doc-owner" className="label">{m.owner}</label>
          <select id="doc-owner" name="ownerId" defaultValue={doc?.ownerId ?? ""} className="field">
            <option value="">{m.noOwner}</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="doc-location" className="label">{m.location}</label>
        <input id="doc-location" name="location" defaultValue={doc?.location} maxLength={300} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.locationHelp}</p>
      </div>
      {/* Nivån Utökad, för en ansvarig: ett externt dokument, och vem som ger ut det. */}
      {external && (
        <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 px-4 py-2">
          <label className="flex min-h-12 items-center gap-3 font-semibold">
            <input type="checkbox" name="external" checked={external.on} onChange={(e) => external.set(e.target.checked)} className="size-5 accent-[var(--color-brand)]" />
            {m.external}
          </label>
          <p className="-mt-2 max-w-[75ch] text-[13px] text-muted">{m.externalHelp}</p>
          {external.on && (
            <div className="pb-2">
              <label htmlFor="doc-issuer" className="label">{m.issuer}</label>
              <input id="doc-issuer" name="issuer" defaultValue={doc?.issuer} maxLength={200} className="field" aria-describedby="doc-issuer-help" />
              <p id="doc-issuer-help" className="pt-1.5 text-[13px] text-muted">{m.issuerHelp}</p>
            </div>
          )}
        </div>
      )}
    </>
  );
}

/** Fälten om en version. Visar direkt när dokumentet ska granskas. */
function VersionFields({ m, prefix, defaults, draft = false }: { m: DocMessages; prefix: string; defaults: { version: string; signedAt: string; validMonths: number }; draft?: boolean }) {
  const [signedAt, setSignedAt] = useState(defaults.signedAt);
  const [months, setMonths] = useState(defaults.validMonths);
  return (
    <>
      <div className={`grid gap-3 ${draft ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
        <div>
          <label htmlFor={`${prefix}-version`} className="label">{m.version}</label>
          <input id={`${prefix}-version`} name="version" defaultValue={defaults.version} required maxLength={20} className="field" />
        </div>
        {/* Ett utkast (nivån Utökad) får sin dag när det godkänns. */}
        {draft ? <input type="hidden" name="signedAt" value={signedAt} /> : (
          <div>
            <label htmlFor={`${prefix}-signed`} className="label">{m.signedAt}</label>
            <input id={`${prefix}-signed`} name="signedAt" type="date" value={signedAt} onChange={(e) => setSignedAt(e.target.value)} required className="field" />
          </div>
        )}
        <div>
          <label htmlFor={`${prefix}-valid`} className="label">{m.validFor}</label>
          <select id={`${prefix}-valid`} name="validMonths" value={months} onChange={(e) => setMonths(Number(e.target.value))} className="field">
            {VALIDITY_MONTHS.map((n) => <option key={n} value={n}>{monthsLabel(n, m)}</option>)}
          </select>
        </div>
      </div>
      {draft ? <p className="max-w-[75ch] text-sm text-muted">{m.newDraftNote}</p> : isIsoDate(signedAt) && <p className="id text-muted">{fmt(m.reviewOn, { date: addMonths(signedAt, months) })}</p>}
    </>
  );
}

export function NewDocumentForm({ m, areas, types, people, today, draft = false, canExternal = false }: { m: DocMessages; areas: Option[]; types: Option[]; people: Option[]; today: string; draft?: boolean; canExternal?: boolean }) {
  const [state, action, pending] = useActionState(createDocument, START);
  const [external, setExternal] = useState(false);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4">
      <DocumentFields m={m} areas={areas} types={types} people={people} external={canExternal ? { on: external, set: setExternal } : undefined} />
      {/* Ett externt dokument får sin version direkt, utan utkast. */}
      <VersionFields key={external ? "direct" : "draft"} m={m} prefix="new" draft={draft && !external} defaults={{ version: "1", signedAt: today, validMonths: 12 }} />
      <Message state={state} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.create}</button>
    </form>
  );
}

export function EditDocumentForm({ m, c, id, areas, types, people, doc, canExternal = false }: { m: DocMessages; c: Common; id: string; areas: Option[]; types: Option[]; people: Option[]; doc: { code: string; title: string; areaId: string; typeId: string; ownerId: string | null; location: string; external: boolean; issuer: string }; canExternal?: boolean }) {
  const [state, action, pending] = useActionState(updateDocument.bind(null, id), START);
  const [external, setExternal] = useState(doc.external);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4 pt-3">
      <DocumentFields m={m} areas={areas} types={types} people={people} doc={doc} external={canExternal ? { on: external, set: setExternal } : undefined} />
      <Message state={state} saved={c.saved} />
      <button type="submit" disabled={pending} className="btn-secondary self-start">{c.save}</button>
    </form>
  );
}

export function VersionForm({ m, c, id, mode, defaults }: { m: DocMessages; c: Common; id: string; mode: "add" | "correct"; defaults: { version: string; signedAt: string; validMonths: number } }) {
  const [state, action, pending] = useActionState((mode === "add" ? addVersion : correctVersion).bind(null, id), START);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) ref.current?.closest("details")?.removeAttribute("open");
  }, [state.done]);
  return (
    <form ref={ref} key={state.done} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4 pt-3">
      <p className="text-sm text-muted">{mode === "add" ? m.registerVersionHelp : m.correctHelp}</p>
      <VersionFields m={m} prefix={mode} defaults={defaults} />
      <Message state={state} />
      <button type="submit" disabled={pending} className={`${mode === "add" ? "btn-primary" : "btn-secondary"} self-start`}>{m.saveVersion}</button>
    </form>
  );
}

export function DeleteForm({ m, id, code }: { m: DocMessages; id: string; code: string }) {
  const [state, action, pending] = useActionState(deleteDocument.bind(null, id), START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pt-3">
      <p className="text-sm text-muted">{fmt(m.removeHelp, { code })}</p>
      <div className="sm:max-w-xs">
        <label htmlFor="del-confirm" className="label">{m.removeConfirm}</label>
        <input id="del-confirm" name="confirm" autoComplete="off" maxLength={40} className="field uppercase" />
      </div>
      <Message state={state} />
      <button type="submit" disabled={pending} className="min-h-12 self-start rounded-2xl border border-danger px-5 text-[15px] font-semibold text-danger hover:bg-danger-bg disabled:opacity-60">{m.remove}</button>
    </form>
  );
}

/** Lägg till ett område eller en typ. */
export function AddNameForm({ m, c, kind }: { m: DocMessages; c: Common; kind: "area" | "type" }) {
  const [state, action, pending] = useActionState(addName.bind(null, kind), START);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) ref.current?.reset();
  }, [state.done]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-2">
      <label htmlFor={`add-${kind}`} className="label mb-0">{kind === "area" ? m.addArea : m.addType}</label>
      <div className="flex flex-wrap gap-2">
        <input id={`add-${kind}`} name="name" required maxLength={80} className="field min-w-0 flex-1 basis-48" />
        <button type="submit" disabled={pending} className="btn-secondary">{c.add}</button>
      </div>
      <Message state={state} />
    </form>
  );
}

/** En rad med ett område eller en typ: byt namn, eller ta bort om inget dokument använder den. */
export function NameRow({ m, c, kind, item, used }: { m: DocMessages; c: Common; kind: "area" | "type"; item: Option; used: number }) {
  const [state, action, pending] = useActionState(renameName.bind(null, kind, item.id), START);
  const [error, setError] = useState<string | null>(null);
  const [removing, start] = useTransition();
  return (
    <li className="flex flex-col gap-2 py-3">
      <form onSubmit={keepOnError(action)} aria-busy={pending || removing} className="flex flex-wrap items-center gap-2">
        <input name="name" defaultValue={item.name} aria-label={`${m.rename}: ${item.name}`} required maxLength={80} className="field min-w-0 flex-1 basis-40" />
        <span className="text-[13px] whitespace-nowrap text-muted">{fmt(m.used, { n: used })}</span>
        <button type="submit" disabled={pending} className="btn-text text-sm">{m.rename}</button>
        {used === 0 && (
          <button type="button" disabled={removing} onClick={() => start(async () => setError(await removeName(kind, item.id)))} className="min-h-12 text-sm font-semibold text-danger underline">
            {c.remove}
          </button>
        )}
      </form>
      <Message state={error ? { error } : state} saved={c.saved} />
    </li>
  );
}
