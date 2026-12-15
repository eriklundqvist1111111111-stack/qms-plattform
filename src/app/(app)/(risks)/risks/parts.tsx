"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { Chip } from "@/components/app/chip";
import { keepOnError } from "@/components/app/keep-on-error";
import type { RiskMessages } from "@/modules/risks/messages";
import { LEVEL_TONE, levelOfScore, riskScore, type Answer } from "@/modules/risks/rules";
import { addOwnRisk, answerRisk, finishReview, removeOwnRisk, type ReviewState, type RiskFields } from "./actions";

type Person = { id: string; name: string };
export type Saved = { answer: Answer; probability: number | null; consequence: number | null; note: string } | null;

const ON = "border-brand bg-brand text-on-brand";
const OFF = "border-line bg-card text-ink enabled:hover:border-brand";

/** Tre knappar på en rad: sannolikheten eller konsekvensen, 1–3. */
function Scale({ legend, labels, value, onChange, disabled }: { legend: string; labels: string[]; value: number | null; onChange: (n: number) => void; disabled: boolean }) {
  return (
    <fieldset className="min-w-0">
      <legend className="label">{legend}</legend>
      <div className="grid grid-cols-3 gap-2">
        {labels.map((label, i) => (
          <button key={label} type="button" aria-pressed={value === i + 1} disabled={disabled} onClick={() => onChange(i + 1)} className={`min-h-12 rounded-xl border-2 px-1 text-sm leading-tight font-semibold ${value === i + 1 ? ON : OFF}`}>
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Det som hör till en risk: sannolikhet, konsekvens, nivån som räknas ut, vad risken består i och åtgärden. */
function Details({ id, m, state, set, openAction, suggestion, people, me, disabled }: {
  id: string; m: RiskMessages; state: { p: number | null; c: number | null; note: string; addAction: boolean };
  set: (patch: Partial<{ p: number | null; c: number | null; note: string; addAction: boolean }>) => void;
  openAction: string | null; suggestion: string; people: Person[]; me: string; disabled: boolean;
}) {
  const level = levelOfScore(riskScore(state.p, state.c));
  const needsAction = level === "HIGH" && !openAction;
  const showAction = !openAction && (needsAction || state.addAction);
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Scale legend={m.probability} labels={[m.p1, m.p2, m.p3]} value={state.p} onChange={(p) => set({ p })} disabled={disabled} />
        <Scale legend={m.consequence} labels={[m.c1, m.c2, m.c3]} value={state.c} onChange={(c) => set({ c })} disabled={disabled} />
      </div>
      {level && (
        <p className="flex items-center gap-2 text-sm font-semibold" role="status">
          {m.levelIs} <Chip tone={LEVEL_TONE[level]}>{level === "HIGH" ? m.riskHigh : level === "MEDIUM" ? m.riskMedium : m.riskLow}</Chip>
        </p>
      )}
      <div>
        <label htmlFor={`${id}-note`} className="label">{m.note}</label>
        <textarea id={`${id}-note`} value={state.note} onChange={(e) => set({ note: e.target.value })} rows={2} maxLength={2000} disabled={disabled} className="field" />
      </div>
      {openAction ? (
        <p className="rounded-xl bg-brand-soft px-3.5 py-2.5 text-sm text-brand-deep">{openAction}</p>
      ) : needsAction ? (
        <p className="text-sm font-semibold text-danger">{m.highNeeds}</p>
      ) : (
        !disabled && (
          <label className="flex min-h-12 items-center gap-3 font-semibold">
            <input type="checkbox" checked={state.addAction} onChange={(e) => set({ addAction: e.target.checked })} className="size-5 shrink-0 accent-[var(--color-brand)]" />
            {m.addAction}
          </label>
        )
      )}
      {showAction && !disabled && (
        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor={`${id}-action`} className="label">{m.actionTitle}</label>
            <input id={`${id}-action`} name="actionTitle" defaultValue={suggestion} maxLength={200} className="field" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${id}-resp`} className="label">{m.responsible}</label>
              <select id={`${id}-resp`} name="responsibleId" defaultValue={me} className="field">
                <option value="">{m.chooseResponsible}</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-due`} className="label">{m.dueDate}</label>
              <input id={`${id}-due`} name="dueDate" type="date" className="field" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Åtgärdens fält läses ur formuläret: de finns bara när en åtgärd ska läggas till. */
function actionFields(form: HTMLFormElement | null): Pick<RiskFields, "actionTitle" | "responsibleId" | "dueDate"> {
  if (!form) return {};
  const fd = new FormData(form);
  return { actionTitle: String(fd.get("actionTitle") ?? ""), responsibleId: String(fd.get("responsibleId") ?? ""), dueDate: String(fd.get("dueDate") ?? "") };
}

function useRisk(saved: Saved) {
  const [state, setState] = useState({ p: saved?.probability ?? null, c: saved?.consequence ?? null, note: saved?.note ?? "", addAction: false });
  const set = (patch: Partial<typeof state>) => setState((s) => ({ ...s, ...patch }));
  const fields = (answer: Answer, form: HTMLFormElement | null): RiskFields => ({ answer, probability: state.p ? String(state.p) : "", consequence: state.c ? String(state.c) : "", note: state.note, addAction: state.addAction ? "1" : "", ...actionFields(form) });
  return { state, set, fields };
}

type CardProps = { m: RiskMessages; saved: Saved; openAction: string | null; suggestion: string; people: Person[]; me: string; readOnly: boolean };

/** En fråga i riskbedömningen. Ja och Gäller inte oss sparas direkt; Nej frågar efter sannolikhet och konsekvens. */
export function QuestionCard({ questionKey, number, text, ...p }: CardProps & { questionKey: string; number: number; text: string }) {
  const { m, saved, readOnly } = p;
  const [answer, setAnswer] = useState<Answer | null>(saved?.answer ?? null);
  const { state, set, fields } = useRisk(saved);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const id = `q-${questionKey.replace(/\./g, "-")}`;

  function save(a: Answer, form: HTMLFormElement | null = null) {
    setError(null);
    setDone(false);
    start(async () => {
      const err = await answerRisk({ questionKey }, fields(a, form)).catch(() => m.errSave);
      if (err) setError(err);
      else {
        setDone(true);
        set({ addAction: false });
      }
    });
  }

  return (
    <li className="card min-w-0 p-5" data-testid="risk-card" aria-busy={pending}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save("NO", e.currentTarget);
        }}
        className="flex flex-col gap-3"
      >
        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="sr-only">{m.question.replace("{n}", String(number))}</legend>
          <p className="leading-snug font-semibold" id={id}>{text}</p>
          <div className="grid max-w-lg grid-cols-3 gap-2" role="group" aria-labelledby={id}>
            {(["YES", "NO", "NA"] as const).map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={answer === a}
                disabled={readOnly || pending}
                onClick={() => {
                  setAnswer(a);
                  setDone(false);
                  if (a !== "NO") save(a);
                }}
                className={`min-h-12 rounded-xl border-2 px-1 text-[15px] leading-tight font-semibold ${answer === a ? ON : OFF} disabled:cursor-default`}
              >
                {a === "YES" ? m.yes : a === "NO" ? m.no : m.na}
              </button>
            ))}
          </div>
        </fieldset>
        {answer === "NO" && (
          <>
            <Details id={id} m={m} state={state} set={set} openAction={p.openAction} suggestion={p.suggestion} people={p.people} me={p.me} disabled={readOnly} />
            {!readOnly && <button type="submit" disabled={pending} className="btn-primary self-start">{m.save}</button>}
          </>
        )}
        {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
        {done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      </form>
    </li>
  );
}

/** Ändrar bedömningen av en egen risk. */
export function OwnRiskEdit({ riskId, ...p }: CardProps & { riskId: string }) {
  const { m } = p;
  const { state, set, fields } = useRisk(p.saved);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  return (
    <form
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setError(null);
        setDone(false);
        start(async () => {
          const err = await answerRisk({ riskId }, fields("NO", form)).catch(() => m.errSave);
          if (err) setError(err);
          else {
            setDone(true);
            set({ addAction: false });
          }
        });
      }}
      className="flex flex-col gap-3 pb-4"
    >
      <Details id={`own-${riskId}`} m={m} state={state} set={set} openAction={p.openAction} suggestion={p.suggestion} people={p.people} me={p.me} disabled={false} />
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      {done && !pending && <p role="status" className="font-semibold text-ok">{m.saved}</p>}
      <button type="submit" disabled={pending} className="btn-secondary self-start">{m.save}</button>
    </form>
  );
}

/** En ny egen risk: vad den är, sannolikhet och konsekvens. */
export function OwnRiskNew({ m, people, me }: { m: RiskMessages; people: Person[]; me: string }) {
  const [title, setTitle] = useState("");
  const { state, set, fields } = useRisk(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setError(null);
        start(async () => {
          const err = await addOwnRisk(title, fields("NO", form)).catch(() => m.errSave);
          if (err) return setError(err);
          setTitle("");
          set({ p: null, c: null, note: "", addAction: false });
          ref.current?.reset();
        });
      }}
      className="flex flex-col gap-3 pb-4"
    >
      <div>
        <label htmlFor="own-new-title" className="label">{m.ownName}</label>
        <input id="own-new-title" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} maxLength={200} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.ownNameHelp}</p>
      </div>
      <Details id="own-new" m={m} state={state} set={set} openAction={null} suggestion={title} people={people} me={me} disabled={false} />
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.addOwnSave}</button>
    </form>
  );
}

export function RemoveOwn({ m, riskId }: { m: RiskMessages; riskId: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      onClick={() => {
        if (window.confirm(m.confirmRemove)) start(() => removeOwnRisk(riskId));
      }}
      className="min-h-12 self-start text-sm font-semibold text-danger underline"
    >
      {m.remove}
    </button>
  );
}

const START: ReviewState = { error: null };

/** Den ansvariga markerar att riskbedömningen är genomgången. */
export function ReviewForm({ m }: { m: RiskMessages }) {
  const [state, action, pending] = useActionState(finishReview, START);
  return (
    <form onSubmit={keepOnError(action)} aria-busy={pending} className="flex flex-col gap-3">
      <p className="text-sm text-muted">{m.reviewHelp}</p>
      <div>
        <label htmlFor="review-note" className="label">{m.reviewNote}</label>
        <input id="review-note" name="note" maxLength={1000} className="field" />
        <p className="pt-1.5 text-[13px] text-muted">{m.reviewNoteHelp}</p>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary self-start">{m.reviewDo}</button>
    </form>
  );
}
