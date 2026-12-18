"use client";

import { FieldError } from "@/components/app/field-error";
import { Check, Undo2 } from "lucide-react";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { keepOnError } from "@/components/app/keep-on-error";
import { GuardedField } from "@/components/guarded-field";
import { NameGuard, type NameGuardWords } from "@/components/name-guard";
import type { Messages } from "@/core/i18n";
import { completeAction, createAction, deleteAction, reopenAction, updateAction, type FormState } from "./actions";

type Person = { id: string; name: string };
type Words = Messages["plan"] & { cancel: string; save: string; add: string; undo: string; remove: string; saveFailed: string };

/** Rutan för att bocka av: frågar hur det blev (frivilligt) och sparar. */
export function CompleteBox({ id, label, w, names = null }: { id: string; label: string; w: Words; names?: NameGuardWords | null }) {
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="contents">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={label} className="-mt-2 -ml-2 flex size-12 shrink-0 items-center justify-center">
        <span className="size-[26px] rounded-lg border-2 border-control bg-card" />
      </button>
      {open && (
        <div aria-busy={pending} className="order-last flex w-full flex-col gap-2 border-t border-line pt-3">
          <label htmlFor={`c-${id}`} className="label">{w.howDidItGo}</label>
          <textarea id={`c-${id}`} value={comment} onChange={(e) => setComment(e.target.value)} rows={2} maxLength={1000} className="field py-2.5" />
          {names && <NameGuard text={comment} onReplace={setComment} words={names} />}
          {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              className="btn-primary flex-1"
              onClick={() =>
                start(async () => {
                  const err = await completeAction(id, comment).catch(() => w.saveFailed);
                  if (err) setError(err);
                })
              }
            >
              <Check size={18} aria-hidden="true" /> {w.markDone}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>{w.cancel}</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ReopenButton({ id, label }: { id: string; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(() => reopenAction(id))} className="btn-text text-sm">
      <Undo2 size={16} aria-hidden="true" /> {label}
    </button>
  );
}

export function DeleteButton({ id, label, confirmText }: { id: string; label: string; confirmText: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm(confirmText)) start(() => deleteAction(id));
      }}
      className="min-h-12 text-sm font-semibold text-danger underline"
    >
      {label}
    </button>
  );
}

/** Formuläret för en ny eller ändrad åtgärd. */
export function ActionForm({ people, action, w, names = null, earliest }: { earliest: string; people: Person[]; action?: { id: string; title: string; responsibleId: string | null; dueDate: string }; w: Words; names?: NameGuardWords | null }) {
  const [state, submit, pending] = useActionState<FormState, FormData>(action ? updateAction : createAction, { error: null });
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && !action) ref.current?.reset();
    if (state.ok) ref.current?.closest("details")?.removeAttribute("open");
  }, [state.ok, action]);
  const p = action ? `e-${action.id}` : "new";
  return (
    <form ref={ref} onSubmit={keepOnError(submit)} aria-busy={pending} className="flex flex-col gap-3 pt-3">
      {action && <input type="hidden" name="id" value={action.id} />}
      <div>
        <label htmlFor={`${p}-title`} className="label">{w.what}</label>
        <GuardedField id={`${p}-title`} name="title" initial={action?.title} required max={200} names={names} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${p}-resp`} className="label">{w.responsible}</label>
          <select id={`${p}-resp`} name="responsibleId" defaultValue={action?.responsibleId ?? ""} className="field">
            <option value="">{w.noneChosen}</option>
            {people.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${p}-due`} className="label">{w.due}</label>
          <input id={`${p}-due`} name="dueDate" type="date" defaultValue={action?.dueDate} min={action ? undefined : earliest} className="field" />
          <FieldError state={state} name="dueDate" id={`${p}-due`} />
        </div>
      </div>
      {state.error && state.field !== "dueDate" && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary self-start">{action ? w.save : w.add}</button>
    </form>
  );
}
