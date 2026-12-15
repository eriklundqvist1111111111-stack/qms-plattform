"use client";

import Link from "next/link";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { fmt } from "@/core/i18n";
import { lowerFirst, parseValue, withinLimits } from "@/core/numbers";
import type { DeliveriesMessages } from "./messages";
import { deliveriesQueue } from "./offline-queue";
import { OUTCOMES, outcomeLabel, type Outcome } from "./rules";

export type DeliveryState = { error?: string; done?: { ok: boolean; issue?: { label: string; href: string | null } | null } };
export type FormReading = { key: string; label: string; measure: string; min: number | null; max: number | null; limit: string; help: string };

/** Mobilen minns namnet mellan gångerna, som på de andra sidorna utan inloggning. */
const NAME_KEY = "qms-reporter-name";

type Props = {
  m: DeliveriesMessages;
  readings: FormReading[];
  checks: { key: string; text: string }[];
  /** Förslag på vem som levererade. */
  suggestions: string[];
  /** Leverantören, när formuläret öppnas från leverantörens sida. */
  supplier?: string;
  /** I appen: åtgärden som sparar. */
  action?: (prev: DeliveryState, form: FormData) => Promise<DeliveryState>;
  /** Bakom platsens QR-kod: platsens kod. Då frågas namnet, och saknas täckning sparas leveransen i mobilen. */
  qr?: { code: string };
};

const pick = "flex min-h-12 cursor-pointer items-center justify-center rounded-2xl border px-3 text-center text-[15px] font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand";
const idle = "border-control bg-card text-ink";

/**
 * Mottagningskontrollen: vem som levererade, det som mäts, frågorna och vad man gjorde. Ett värde utanför
 * gränsen syns direkt. Används i appen (`action`) och bakom platsens QR-kod (`qr`). Servern kontrollerar
 * allt en gång till.
 */
export function DeliveryForm({ m, readings, checks, suggestions, supplier = "", action, qr }: Props) {
  const [state, setState] = useState<DeliveryState>({});
  const [pending, start] = useTransition();
  const [values, setValues] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<Record<string, "yes" | "no">>({});
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [name, setName] = useState("");
  const [offline, setOffline] = useState(false);
  const [waiting, setWaiting] = useState(0);
  // Formuläret byts ut när en leverans är sparad, så att fälten blir tomma.
  const [round, setRound] = useState(0);

  // Bakom QR-koden: skicka det som ligger i kön när sidan öppnas, när nätet kommer tillbaka och var 30:e sekund.
  useEffect(() => {
    if (!qr) return;
    setName(localStorage.getItem(NAME_KEY) ?? "");
    const tryFlush = async () => {
      await deliveriesQueue.flush().catch(() => 0);
      setWaiting((await deliveriesQueue.queued().catch(() => [])).length);
    };
    void tryFlush();
    window.addEventListener("online", tryFlush);
    const timer = setInterval(tryFlush, 30_000);
    return () => {
      window.removeEventListener("online", tryFlush);
      clearInterval(timer);
    };
  }, [qr]);

  const outside = (r: FormReading) => {
    const v = parseValue(values[r.key] ?? "");
    return v !== null && !withinLimits(v, r);
  };

  /**
   * Det som kontrolleras i mobilen innan leveransen skickas eller sparas i kön: annars skulle ett fel
   * upptäckas först när nätet är tillbaka, och då är ingen kvar som kan rätta det. Svarar med felet, eller null.
   */
  function check(form: FormData): string | null {
    if (String(form.get("supplier") ?? "").trim().length < 2) return m.errSupplier;
    for (const r of readings) {
      const raw = (values[r.key] ?? "").trim();
      if (raw !== "" && parseValue(raw) === null) return m.errValue;
    }
    if (checks.some((c) => !answers[c.key])) return m.errCheck;
    if (!outcome) return m.errOutcome;
    return name.trim().length < 2 ? m.errByName : null;
  }

  function again() {
    setValues({});
    setAnswers({});
    setOutcome(null);
    setOffline(false);
    setState({});
    setRound((n) => n + 1);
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
    const wrong = check(form);
    if (wrong) return setState({ error: wrong });
    const fields: Record<string, string> = { receivedAt: new Date().toISOString() };
    for (const [k, v] of form.entries()) if (typeof v === "string") fields[k] = v;
    const item = { clientId: crypto.randomUUID(), code: qr.code, fields, queuedAt: Date.now() };
    start(async () => {
      const result = await deliveriesQueue.send(item);
      if (result.ok) setState({ done: { ok: result.data.ok } });
      else if (result.offline) {
        // Går det inte att spara i mobilen heller (t.ex. privat läge) får personen försöka igen.
        const saved = await deliveriesQueue.enqueue(item).then(() => true, () => false);
        if (!saved) return setState({ error: m.errOffline });
        setOffline(true);
        setWaiting((await deliveriesQueue.queued().catch(() => [])).length);
        setState({});
      } else return setState({ error: result.error ?? m.errSave });
      localStorage.setItem(NAME_KEY, name.trim());
    });
  }

  const waitingLine = waiting > 0 && <p role="note" className="rounded-2xl bg-info-bg px-4 py-3 text-sm font-semibold text-info">{fmt(m.waiting, { n: waiting })}</p>;

  if (offline) {
    return (
      <div className="flex flex-col gap-4">
        <div role="status" className="flex flex-col gap-1 rounded-2xl bg-info-bg p-5 text-info">
          <p className="text-xl font-semibold">{m.savedOffline}</p>
          <p>{m.savedOfflineHelp}</p>
        </div>
        {/* Sidan laddas inte om: utan nät skulle den inte gå att öppna igen. */}
        <button type="button" className="btn-secondary self-start" onClick={again}>{m.more}</button>
      </div>
    );
  }

  if (state.done) {
    const issue = state.done.issue;
    return (
      <div className="flex flex-col gap-4">
        <div role="status" className={`flex flex-col gap-1 rounded-2xl p-5 ${state.done.ok ? "bg-ok-bg text-ok" : "bg-warn-bg text-warn"}`}>
          <p className="text-xl font-semibold">{m.thanks}</p>
          {state.done.ok ? <p>{m.thanksOk}</p> : issue ? <p className="font-semibold">{fmt(m.thanksBecame, { label: issue.label })}</p> : <p className="font-semibold">{m.thanksBad}</p>}
        </div>
        {waitingLine}
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={again} className="btn-secondary">{m.more}</button>
          {issue?.href && <Link href={issue.href} className="btn-secondary">{issue.label}</Link>}
          {!qr && <Link href="/deliveries" className="btn-secondary">{m.back}</Link>}
        </div>
      </div>
    );
  }

  return (
    <form key={round} onSubmit={send} aria-busy={pending} noValidate className="flex flex-col gap-4">
      {waitingLine}
      <div>
        <label htmlFor="delivery-supplier" className="label">{m.supplier}</label>
        <input id="delivery-supplier" name="supplier" defaultValue={supplier} maxLength={100} list="delivery-suppliers" autoComplete="off" className="field" aria-describedby={suggestions.length ? "delivery-supplier-help" : undefined} />
        <datalist id="delivery-suppliers">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
        {suggestions.length > 0 && <p id="delivery-supplier-help" className="pt-1.5 text-[13px] text-muted">{m.supplierHelp}</p>}
      </div>
      <div>
        <label htmlFor="delivery-what" className="label">{m.what}</label>
        <input id="delivery-what" name="what" maxLength={200} autoComplete="off" className="field" aria-describedby="delivery-what-help" />
        <p id="delivery-what-help" className="pt-1.5 text-[13px] text-muted">{m.whatHelp}</p>
      </div>
      {readings.map((r) => (
        <div key={r.key} className="card flex flex-col gap-2 p-4">
          <div>
            <label htmlFor={`r_${r.key}`} className="block font-semibold">{r.measure ? fmt(m.valueFor, { label: r.label, measure: r.measure }) : r.label}</label>
            <p id={`rh_${r.key}`} className="text-sm text-muted">{[r.help || r.limit, m.emptyHelp].filter(Boolean).join(" ")}</p>
          </div>
          <input
            id={`r_${r.key}`} name={`r_${r.key}`} inputMode="text" autoComplete="off" maxLength={12}
            value={values[r.key] ?? ""} onChange={(e) => setValues((prev) => ({ ...prev, [r.key]: e.target.value }))}
            aria-describedby={outside(r) ? `rh_${r.key} ro_${r.key}` : `rh_${r.key}`} className="field text-xl font-semibold"
          />
          {outside(r) && <p id={`ro_${r.key}`} role="alert" className="font-semibold text-danger">{fmt(m.outHint, { limit: lowerFirst(r.limit) })}</p>}
        </div>
      ))}
      {checks.map((c) => (
        <div key={c.key} className="card p-4">
          {/* Kortet ligger utanför fältgruppen: annars hamnar frågan mitt på kortets kant. */}
          <fieldset>
            <legend className="mb-3 font-semibold">{c.text}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["yes", "no"] as const).map((a) => (
                <label key={a} className={`${pick} ${answers[c.key] === a ? (a === "yes" ? "border-transparent bg-ok-bg text-ok" : "border-transparent bg-danger-bg text-danger") : idle}`}>
                  <input type="radio" name={`c_${c.key}`} value={a} checked={answers[c.key] === a} onChange={() => setAnswers((prev) => ({ ...prev, [c.key]: a }))} className="sr-only" />
                  {a === "yes" ? m.yes : m.no}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      ))}
      <div className="card p-4">
        <fieldset>
          <legend className="mb-3 font-semibold">{m.outcome}</legend>
          <div className="flex flex-col gap-2">
            {OUTCOMES.map((o) => (
              <label key={o} className={`${pick} justify-start ${outcome === o ? (o === "all" ? "border-transparent bg-ok-bg text-ok" : "border-transparent bg-warn-bg text-warn") : idle}`}>
                <input type="radio" name="outcome" value={o} checked={outcome === o} onChange={() => setOutcome(o)} className="sr-only" />
                {outcomeLabel(o, m)}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div>
        <label htmlFor="delivery-note" className="label">{m.note}</label>
        <textarea id="delivery-note" name="note" maxLength={500} rows={2} className="field" aria-describedby="delivery-note-help" />
        <p id="delivery-note-help" className="pt-1.5 text-[13px] text-muted">{m.noteHelp}</p>
      </div>
      {qr && (
        <div>
          <label htmlFor="delivery-name" className="label">{m.byName}</label>
          <input id="delivery-name" name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" className="field" />
        </div>
      )}
      {/* Fältet syns inte för människor. En robot som fyller i det får ett vanligt svar, men inget sparas. */}
      {qr && (
        <div aria-hidden="true" className="hidden">
          <label htmlFor="delivery-website">Website</label>
          <input id="delivery-website" name="website" tabIndex={-1} autoComplete="off" />
        </div>
      )}
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{pending ? m.saving : m.save}</button>
    </form>
  );
}
