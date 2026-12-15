"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { fmt } from "@/core/i18n";
import type { LogsMessages } from "./messages";
import { readingsQueue } from "./offline-queue";
import { lowerFirst, parseValue, withinLimits } from "./rules";

export type LogState = { error?: string; done?: { saved: number; out: number } };
export type LogFormPoint = { id: string; name: string; measure: string; min: number | null; max: number | null; limit: string; latest: string | null; handled: string[] };

/** Mobilen minns namnet mellan gångerna, som på de andra sidorna utan inloggning. */
const NAME_KEY = "qms-reporter-name";

type Props = {
  m: LogsMessages;
  points: LogFormPoint[];
  /** I appen: åtgärden som sparar. */
  action?: (prev: LogState, form: FormData) => Promise<LogState>;
  /** Bakom platsens QR-kod: platsens kod. Då frågas namnet, och saknas täckning sparas värdena i mobilen. */
  qr?: { code: string };
};

/**
 * Mätvärden för en eller flera mätpunkter. Ett värde utanför gränsen visar det direkt, och frågar vad man
 * gjorde. Används i appen (`action`) och bakom platsens QR-kod (`qr`). Servern kontrollerar allt en gång till.
 */
export function LogForm({ m, points, action, qr }: Props) {
  const [state, setState] = useState<LogState>({});
  const [pending, start] = useTransition();
  const [values, setValues] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  // Sparat i mobilen i stället för skickat: antalet värden.
  const [offline, setOffline] = useState<number | null>(null);
  const [waiting, setWaiting] = useState(0);

  // Bakom QR-koden: skicka det som ligger i kön när sidan öppnas, när nätet kommer tillbaka och var 30:e sekund.
  useEffect(() => {
    if (!qr) return;
    setName(localStorage.getItem(NAME_KEY) ?? "");
    const tryFlush = async () => {
      await readingsQueue.flush().catch(() => 0);
      setWaiting((await readingsQueue.queued().catch(() => [])).reduce((n, r) => n + r.count, 0));
    };
    void tryFlush();
    window.addEventListener("online", tryFlush);
    const timer = setInterval(tryFlush, 30_000);
    return () => {
      window.removeEventListener("online", tryFlush);
      clearInterval(timer);
    };
  }, [qr]);

  const outside = (p: LogFormPoint) => {
    const v = parseValue(values[p.id] ?? "");
    return v !== null && !withinLimits(v, p);
  };

  /**
   * Det som kontrolleras i mobilen innan värdena skickas eller sparas i kön: annars skulle ett fel upptäckas
   * först när nätet är tillbaka, och då är ingen kvar som kan rätta det. Svarar med felet, eller antalet värden.
   */
  function check(form: FormData): string | number {
    if (name.trim().length < 2) return m.errByName;
    let count = 0;
    for (const p of points) {
      const raw = (values[p.id] ?? "").trim();
      if (raw === "") continue;
      const v = parseValue(raw);
      if (v === null) return m.errValue;
      if (!withinLimits(v, p) && String(form.get(`h_${p.id}`) ?? "") === "") return m.errHandled;
      count++;
    }
    return count === 0 ? m.errNothing : count;
  }

  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (!qr) {
      // I appen: saknas nätet står det man skrev kvar, och sidan säger vad som hände.
      return start(async () => {
        try {
          setState(await action!({}, form));
        } catch {
          setState({ error: m.errOffline });
        }
      });
    }
    const checked = check(form);
    if (typeof checked === "string") return setState({ error: checked });
    const fields: Record<string, string> = { measuredAt: new Date().toISOString() };
    for (const [k, v] of form.entries()) if (typeof v === "string") fields[k] = v;
    const item = { clientId: crypto.randomUUID(), code: qr.code, fields, count: checked, queuedAt: Date.now() };
    start(async () => {
      const result = await readingsQueue.send(item);
      if (result.ok) setState({ done: result.data });
      else if (result.offline) {
        // Går det inte att spara i mobilen heller (t.ex. privat läge) får personen försöka igen.
        const saved = await readingsQueue.enqueue(item).then(() => true, () => false);
        if (!saved) return setState({ error: m.errOffline });
        setOffline(checked);
        setWaiting((await readingsQueue.queued().catch(() => [])).reduce((n, r) => n + r.count, 0));
        setState({});
      } else return setState({ error: result.error ?? m.errSave });
      localStorage.setItem(NAME_KEY, name.trim());
    });
  }

  const waitingLine = waiting > 0 && <p role="note" className="rounded-2xl bg-info-bg px-4 py-3 text-sm font-semibold text-info">{fmt(m.waiting, { n: waiting })}</p>;

  if (offline !== null) {
    return (
      <div className="flex flex-col gap-4">
        <div role="status" className="flex flex-col gap-1 rounded-2xl bg-info-bg p-5 text-info">
          <p className="text-xl font-semibold">{m.savedOffline}</p>
          <p>{m.savedOfflineHelp}</p>
        </div>
        {/* Sidan laddas inte om: utan nät skulle den inte gå att öppna igen. */}
        <button
          type="button" className="btn-secondary self-start"
          onClick={() => {
            setValues({});
            setOffline(null);
          }}
        >
          {m.logMore}
        </button>
      </div>
    );
  }

  if (state.done) {
    return (
      <div className="flex flex-col gap-4">
        <div role="status" className={`flex flex-col gap-1 rounded-2xl p-5 ${state.done.out ? "bg-warn-bg text-warn" : "bg-ok-bg text-ok"}`}>
          <p className="text-xl font-semibold">{m.thanks}</p>
          <p>{fmt(m.thanksCount, { n: state.done.saved })}</p>
          {state.done.out > 0 && <p className="font-semibold">{fmt(m.thanksOut, { n: state.done.out })}</p>}
        </div>
        {waitingLine}
        {/* Sidan laddas om, så att de senaste värdena och läget stämmer. */}
        <button type="button" onClick={() => window.location.reload()} className="btn-secondary self-start">{m.logMore}</button>
      </div>
    );
  }

  return (
    <form onSubmit={send} aria-busy={pending} noValidate className="flex flex-col gap-4">
      {waitingLine}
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
      {qr && (
        <div>
          <label htmlFor="log-name" className="label">{m.byName}</label>
          <input id="log-name" name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" className="field" />
        </div>
      )}
      {/* Fältet syns inte för människor. En robot som fyller i det får ett vanligt svar, men inget sparas. */}
      {qr && (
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
