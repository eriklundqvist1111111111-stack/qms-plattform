"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import type { SuppliersMessages } from "@/modules/suppliers/messages";
import { VERDICTS, verdictLabel } from "@/modules/suppliers/rules";
import { addSupplier, createCert, createReview, deleteCert, editCert, editSupplier, supplierActive, type FormState } from "./actions";

const START: FormState = { error: null };
type M = SuppliersMessages;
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

export type SupplierFields = { id: string; name: string; supplies: string; contact: string; phone: string; email: string; note: string; critical: boolean; ownerId: string };

/** En leverantör: namn, vad som köps, kontakten, och om den är viktig för kvaliteten. Ny när `supplier` saknas. */
export function SupplierForm({ m, users, supplier }: { m: M; users: Option[]; supplier?: SupplierFields }) {
  const [state, action, pending] = useActionState(supplier ? editSupplier.bind(null, supplier.id) : addSupplier, START);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done && !supplier) ref.current?.reset();
  }, [state.done, supplier]);
  const id = supplier ? "edit-supplier" : "new-supplier";
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className="label">{m.name}</label>
          <input id={`${id}-name`} name="name" defaultValue={supplier?.name} required minLength={2} maxLength={120} autoComplete="off" className="field" />
        </div>
        <div>
          <label htmlFor={`${id}-supplies`} className="label">{m.supplies}</label>
          <input id={`${id}-supplies`} name="supplies" defaultValue={supplier?.supplies} maxLength={200} className="field" />
          <p className="pt-1.5 text-[13px] text-muted">{m.suppliesHelp}</p>
        </div>
        <div>
          <label htmlFor={`${id}-contact`} className="label">{m.contact}</label>
          <input id={`${id}-contact`} name="contact" defaultValue={supplier?.contact} maxLength={120} autoComplete="off" className="field" />
        </div>
        <div>
          <label htmlFor={`${id}-phone`} className="label">{m.phone}</label>
          <input id={`${id}-phone`} name="phone" type="tel" defaultValue={supplier?.phone} maxLength={40} autoComplete="off" className="field" />
        </div>
        <div>
          <label htmlFor={`${id}-email`} className="label">{m.email}</label>
          <input id={`${id}-email`} name="email" type="email" defaultValue={supplier?.email} maxLength={200} autoComplete="off" className="field" />
        </div>
        <div>
          <label htmlFor={`${id}-owner`} className="label">{m.owner}</label>
          <select id={`${id}-owner`} name="ownerId" defaultValue={supplier?.ownerId ?? ""} className="field">
            <option value="">{m.noOwner}</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <p className="pt-1.5 text-[13px] text-muted">{m.ownerHelp}</p>
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-note`} className="label">{m.note}</label>
        <textarea id={`${id}-note`} name="note" defaultValue={supplier?.note} rows={2} maxLength={1000} className="field" />
      </div>
      <div>
        <label className="flex min-h-12 items-center gap-3">
          <input id={`${id}-critical`} type="checkbox" name="critical" value="1" defaultChecked={supplier?.critical} className={CHECK} />
          {m.critical}
        </label>
        <p className="text-[13px] text-muted">{m.criticalHelp}</p>
      </div>
      <Result state={state} pending={pending} saved={m.saved} />
      <button type="submit" disabled={pending} className={`${supplier ? "btn-secondary" : "btn-primary"} self-start`}>{supplier ? m.save : m.create}</button>
    </form>
  );
}

/** Används inte längre / används igen. */
export function ActiveButton({ id, active, label }: { id: string; active: boolean; label: string }) {
  const [pending, start] = useTransition();
  return <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(() => supplierActive(id, active))} className="btn-secondary self-start">{label}</button>;
}

/** Ett intyg eller avtal: vad det är, hur länge det gäller och var det finns. Nytt när `cert` saknas. */
export function CertForm({ m, supplierId, suggestions = [], cert }: { m: M; supplierId: string; suggestions?: string[]; cert?: { id: string; name: string; expiresAt: string; location: string } }) {
  const [state, action, pending] = useActionState(cert ? editCert.bind(null, cert.id) : createCert.bind(null, supplierId), START);
  const [name, setName] = useState(cert?.name ?? "");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done && !cert) {
      ref.current?.reset();
      setName("");
    }
  }, [state.done, cert]);
  const id = cert ? `cert-${cert.id}` : "new-cert";
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3 pb-4">
      {suggestions.length > 0 && (
        <fieldset>
          <legend className="label">{m.certSuggestions}</legend>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button key={s} type="button" onClick={() => setName(s)} className="min-h-12 rounded-full border border-line bg-card px-4 text-sm font-semibold text-ink hover:border-brand">{s}</button>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className="label">{m.certName}</label>
          <input id={`${id}-name`} name="name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} autoComplete="off" className="field" />
        </div>
        <div>
          <label htmlFor={`${id}-expires`} className="label">{m.expiresAt}</label>
          <input id={`${id}-expires`} name="expiresAt" type="date" defaultValue={cert?.expiresAt} className="field" />
          <p className="pt-1.5 text-[13px] text-muted">{m.expiresAtHelp}</p>
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-location`} className="label">{m.location}</label>
        <input id={`${id}-location`} name="location" defaultValue={cert?.location} maxLength={300} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.locationHelp}</p>
      </div>
      <Result state={state} pending={pending} saved={m.saved} />
      <button type="submit" disabled={pending} className={`${cert ? "btn-secondary" : "btn-primary"} self-start`}>{cert ? m.save : m.createCert}</button>
    </form>
  );
}

export function RemoveCertButton({ m, id }: { m: M; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      onClick={() => {
        if (window.confirm(m.confirmRemoveCert)) start(() => deleteCert(id));
      }}
      className="min-h-12 self-start text-left text-sm font-semibold text-danger underline"
    >
      {m.removeCert}
    </button>
  );
}

/** En bedömning: när, vad den blir, vad som fungerar, en kommentar och (om man vill) en åtgärd. */
export function ReviewForm({ m, supplierId, points, today, hint }: { m: M; supplierId: string; points: { key: string; label: string }[]; today: string; hint: string[] }) {
  const [state, action, pending] = useActionState(createReview.bind(null, supplierId), START);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) ref.current?.reset();
  }, [state.done]);
  return (
    <form ref={ref} onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-4 pb-4">
      {hint.map((h) => <p key={h} className="rounded-xl bg-brand-soft p-3.5 text-sm text-brand-deep">{h}</p>)}
      <div className="max-w-xs">
        <label htmlFor="review-at" className="label">{m.reviewedAt}</label>
        <input id="review-at" name="reviewedAt" type="date" defaultValue={today} max={today} required className="field" />
      </div>
      <fieldset className="flex flex-col">
        <legend className="label">{m.points}</legend>
        {points.map((p) => (
          <label key={p.key} className="flex min-h-12 items-center gap-3 py-1 leading-snug">
            <input type="checkbox" name="checks" value={p.key} className={CHECK} />
            {p.label}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-col">
        <legend className="label">{m.verdict}</legend>
        {VERDICTS.map((v) => (
          <label key={v} className="flex min-h-12 items-center gap-3">
            <input type="radio" name="verdict" value={v} required className={CHECK} />
            {verdictLabel(v, m)}
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor="review-comment" className="label">{m.comment}</label>
        <textarea id="review-comment" name="comment" rows={3} maxLength={2000} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.commentHelp}</p>
      </div>
      <div>
        <label htmlFor="review-action" className="label">{m.actionTitle}</label>
        <input id="review-action" name="actionTitle" maxLength={200} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.actionHelp}</p>
      </div>
      <Result state={state} pending={pending} saved={m.saved} />
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.saveReview}</button>
    </form>
  );
}
