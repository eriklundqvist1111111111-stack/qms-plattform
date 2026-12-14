"use client";

import { useActionState, useState } from "react";
import { PhotoPicker } from "@/components/app/photo-picker";
import { fmt } from "@/core/i18n";
import type { CheckMessages } from "./messages";
import { ANSWERS, PHOTO_MAX_SIDE, type Answer } from "./rules";

export type RunState = { error?: string; done?: { issues: number } };

/**
 * Checklistan i mobilen: varje punkt får OK, Brist eller Gäller inte. En brist får en anteckning och, om
 * avvikelserna tar emot den, en bild. Används både i appen och bakom platsens QR-kod (`askName`).
 */
export function RunForm({ m, items, action, photos, askName }: { m: CheckMessages; items: string[]; action: (prev: RunState, form: FormData) => Promise<RunState>; photos: boolean; askName: boolean }) {
  const [state, submit, pending] = useActionState(action, {});
  const [answers, setAnswers] = useState<(Answer | null)[]>(() => items.map(() => null));
  const [pics, setPics] = useState<Record<number, Blob[]>>({});
  const [error, setError] = useState<string | null>(null);
  const label: Record<Answer, string> = { ok: m.ok, issue: m.issue, na: m.na };
  // Färgen följer svaret, men ordet står alltid kvar.
  const chosen: Record<Answer, string> = { ok: "border-transparent bg-ok-bg text-ok", issue: "border-transparent bg-danger-bg text-danger", na: "border-transparent bg-surface-2 text-ink" };

  function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const missing = answers.filter((a) => a === null).length;
    if (missing) return setError(fmt(m.errMissing, { n: missing }));
    setError(null);
    const form = new FormData(e.currentTarget);
    for (const [i, list] of Object.entries(pics)) if (answers[Number(i)] === "issue" && list[0]) form.set(`p${i}`, list[0], `brist-${i}.jpg`);
    submit(form);
  }

  if (state.done) {
    return (
      <div role="status" className="flex flex-col gap-1 rounded-2xl bg-ok-bg p-5 text-ok">
        <p className="text-xl font-semibold">{m.thanks}</p>
        {state.done.issues > 0 && <p>{state.done.issues === 1 ? m.thanksIssueOne : fmt(m.thanksIssues, { n: state.done.issues })}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={send} aria-busy={pending} noValidate className="flex flex-col gap-4">
      <ol className="flex flex-col gap-3">
        {items.map((text, i) => (
          <li key={i} className="card p-4">
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-3 font-semibold">{text}</legend>
              <div className="grid grid-cols-3 gap-2">
                {ANSWERS.map((a) => (
                  <label key={a} className={`flex min-h-12 cursor-pointer items-center justify-center rounded-2xl border px-2 text-center text-[15px] font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${answers[i] === a ? chosen[a] : "border-control bg-card text-ink"}`}>
                    <input type="radio" name={`a${i}`} value={a} checked={answers[i] === a} onChange={() => setAnswers((prev) => prev.map((v, n) => (n === i ? a : v)))} className="sr-only" />
                    {label[a]}
                  </label>
                ))}
              </div>
              {answers[i] === "issue" && (
                <>
                  <div>
                    <label htmlFor={`n${i}`} className="label">{m.issueNote}</label>
                    <input id={`n${i}`} name={`n${i}`} maxLength={1000} className="field" />
                  </div>
                  {photos && (
                    <PhotoPicker
                      photos={pics[i] ?? []} onChange={(next) => setPics((prev) => ({ ...prev, [i]: next }))} max={1} maxSide={PHOTO_MAX_SIDE}
                      labels={{ title: m.issuePhoto, add: m.photoAdd, remove: m.photoRemove, max: m.photoMax, errRead: m.errPhoto }}
                    />
                  )}
                </>
              )}
            </fieldset>
          </li>
        ))}
      </ol>
      <div>
        <label htmlFor="run-note" className="label">{m.runNote}</label>
        <textarea id="run-note" name="note" maxLength={2000} rows={2} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.runNoteHelp}</p>
      </div>
      {askName && (
        <div>
          <label htmlFor="run-name" className="label">{m.doneByName}</label>
          <input id="run-name" name="name" maxLength={100} autoComplete="name" className="field" />
        </div>
      )}
      {(error || state.error) && <p role="alert" className="font-semibold text-danger">{error ?? state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{pending ? m.saving : m.saveRun}</button>
    </form>
  );
}
