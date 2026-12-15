"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { fmt } from "@/core/i18n";
import type { LogsMessages } from "./messages";
import { lowerFirst, parseValue, withinLimits } from "./rules";

export type LogState = { error?: string; done?: { saved: number; out: number } };
export type LogFormPoint = { id: string; name: string; measure: string; min: number | null; max: number | null; limit: string; latest: string | null; handled: string[] };

/** Mobilen minns namnet mellan gångerna, som på de andra sidorna utan inloggning. */
const NAME_KEY = "qms-reporter-name";

/**
 * Mätvärden för en eller flera mätpunkter. Ett värde utanför gränsen visar det direkt, och frågar vad man
 * gjorde. Används i appen och bakom platsens QR-kod (`askName`). Servern kontrollerar allt en gång till.
 */
export function LogForm({ m, points, action, askName }: { m: LogsMessages; points: LogFormPoint[]; action: (prev: LogState, form: FormData) => Promise<LogState>; askName: boolean }) {
  const [state, setState] = useState<LogState>({});
  const [pending, start] = useTransition();
  const [values, setValues] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  useEffect(() => {
    if (askName) setName(localStorage.getItem(NAME_KEY) ?? "");
  }, [askName]);
  useEffect(() => {
    if (state.done && askName && name.trim()) localStorage.setItem(NAME_KEY, name.trim());
    // Namnet sparas bara när mätvärdena har gått fram.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.done]);

  if (state.done) {
    return (
      <div className="flex flex-col gap-4">
        <div role="status" className={`flex flex-col gap-1 rounded-2xl p-5 ${state.done.out ? "bg-warn-bg text-warn" : "bg-ok-bg text-ok"}`}>
          <p className="text-xl font-semibold">{m.thanks}</p>
          <p>{fmt(m.thanksCount, { n: state.done.saved })}</p>
          {state.done.out > 0 && <p className="font-semibold">{fmt(m.thanksOut, { n: state.done.out })}</p>}
        </div>
        {/* Sidan laddas om, så att de senaste värdena och läget stämmer. */}
        <button type="button" onClick={() => window.location.reload()} className="btn-secondary self-start">{m.logMore}</button>
      </div>
    );
  }

  // Formuläret skickas för hand: saknas nätet står det man skrev kvar, och sidan säger vad som hände.
  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    start(async () => {
      try {
        setState(await action({}, form));
      } catch {
        setState({ error: m.errOffline });
      }
    });
  }

  const outside = (p: LogFormPoint) => {
    const v = parseValue(values[p.id] ?? "");
    return v !== null && !withinLimits(v, p);
  };

  return (
    <form onSubmit={send} aria-busy={pending} noValidate className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {points.map((p) => (
          <li key={p.id} className="card flex flex-col gap-3 p-4">
            <div>
              <label htmlFor={`v_${p.id}`} className="block font-semibold">{p.measure ? fmt(m.valueFor, { name: p.name, measure: p.measure }) : p.name}</label>
              <p className="text-sm text-muted">{p.limit}{p.latest ? ` · ${p.latest}` : ""}</p>
            </div>
            <input
              id={`v_${p.id}`} name={`v_${p.id}`} inputMode="decimal" autoComplete="off" maxLength={12}
              value={values[p.id] ?? ""} onChange={(e) => setValues((prev) => ({ ...prev, [p.id]: e.target.value }))}
              aria-describedby={outside(p) ? `o_${p.id}` : undefined} className="field text-xl font-semibold"
            />
            {outside(p) && (
              <>
                <p id={`o_${p.id}`} role="alert" className="font-semibold text-danger">{fmt(m.outHint, { limit: lowerFirst(p.limit) })}</p>
                <div>
                  <label htmlFor={`h_${p.id}`} className="label">{m.handled}</label>
                  <select id={`h_${p.id}`} name={`h_${p.id}`} defaultValue="" className="field">
                    <option value="" disabled>{m.handledPick}</option>
                    {p.handled.map((text, i) => <option key={i} value={i}>{text}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor={`n_${p.id}`} className="label">{m.note}</label>
                  <input id={`n_${p.id}`} name={`n_${p.id}`} maxLength={500} className="field" />
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      {askName && (
        <div>
          <label htmlFor="log-name" className="label">{m.byName}</label>
          <input id="log-name" name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" className="field" />
        </div>
      )}
      {/* Fältet syns inte för människor. En robot som fyller i det får ett vanligt svar, men inget sparas. */}
      {askName && (
        <div aria-hidden="true" className="hidden">
          <label htmlFor="log-website">Website</label>
          <input id="log-website" name="website" tabIndex={-1} autoComplete="off" />
        </div>
      )}
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{pending ? m.saving : m.saveReadings}</button>
    </form>
  );
}
