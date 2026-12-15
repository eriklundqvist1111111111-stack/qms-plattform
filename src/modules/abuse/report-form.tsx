"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { NameGuard } from "@/components/name-guard";
import { fmt } from "@/core/i18n";
import { findNames } from "@/core/name-guard";
import type { PrivacyWords } from "@/packs/privacy-for";
import type { AbuseMessages } from "./messages";
import { casesQueue } from "./offline-queue";

export type ReportState = { error?: string; done?: { must: boolean; number?: number } };

/** Mobilen minns namnet mellan gångerna, som på de andra sidorna utan inloggning. */
const NAME_KEY = "qms-reporter-name";

type Props = {
  m: AbuseMessages;
  /** Paketets regler om personuppgifter: raden vid texten, och spärren mot barns namn. */
  privacy: PrivacyWords | null;
  places?: { id: string; name: string }[];
  /** I appen: åtgärden som sparar. */
  action?: (prev: ReportState, form: FormData) => Promise<ReportState>;
  /** Bakom platsens QR-kod: platsens kod. Då frågas namnet, och saknas täckning sparas rapporten i mobilen. */
  qr?: { code: string };
};

/**
 * Rapporten när ett barn kan ha blivit kränkt: vad som har hänt, och de två frågorna som avgör om rektorn
 * ska anmäla händelsen till huvudmannen. Används i appen (`action`) och bakom platsens QR-kod (`qr`).
 */
export function CaseReportForm({ m, privacy, places = [], action, qr }: Props) {
  const [state, setState] = useState<ReportState>({});
  const [pending, start] = useTransition();
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [offline, setOffline] = useState(false);
  const [waiting, setWaiting] = useState(0);
  // Texten som personen redan har fått frågan om: ett namn som står kvar får stå (en vuxen), och frågan ställs en gång.
  const [asked, setAsked] = useState("");
  const [round, setRound] = useState(0);

  // Bakom QR-koden: skicka det som ligger i kön när sidan öppnas, när nätet kommer tillbaka och var 30:e sekund.
  useEffect(() => {
    if (!qr) return;
    setName(localStorage.getItem(NAME_KEY) ?? "");
    const tryFlush = async () => {
      await casesQueue.flush().catch(() => 0);
      setWaiting((await casesQueue.queued().catch(() => [])).length);
    };
    void tryFlush();
    window.addEventListener("online", tryFlush);
    const timer = setInterval(tryFlush, 30_000);
    return () => {
      window.removeEventListener("online", tryFlush);
      clearInterval(timer);
    };
  }, [qr]);

  function again() {
    setText("");
    setAsked("");
    setOffline(false);
    setState({});
    setRound((n) => n + 1);
  }

  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (text.trim().length < 3) return setState({ error: m.errText });
    if (qr && name.trim().length < 2) return setState({ error: m.errReporter });
    if (privacy?.names && asked !== text && findNames(text, [name]).length > 0) {
      setAsked(text);
      return setState({ error: privacy.names.again });
    }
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
    const fields: Record<string, string> = { reportedAt: new Date().toISOString() };
    for (const [k, v] of form.entries()) if (typeof v === "string") fields[k] = v;
    const item = { clientId: crypto.randomUUID(), code: qr.code, fields, queuedAt: Date.now() };
    start(async () => {
      const result = await casesQueue.send(item);
      if (result.ok) setState({ done: { must: result.data.must } });
      else if (result.offline) {
        // Går det inte att spara i mobilen heller (t.ex. privat läge) får personen försöka igen.
        const saved = await casesQueue.enqueue(item).then(() => true, () => false);
        if (!saved) return setState({ error: m.errOffline });
        setOffline(true);
        setWaiting((await casesQueue.queued().catch(() => [])).length);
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
        <button type="button" className="btn-secondary self-start" onClick={again}>{m.another}</button>
      </div>
    );
  }

  if (state.done) {
    return (
      <div className="flex flex-col gap-4">
        <div role="status" className="flex flex-col gap-1 rounded-2xl bg-ok-bg p-5 text-ok">
          <p className="text-xl font-semibold">{m.thanks}</p>
          {state.done.number && <p>{fmt(m.reportedInApp, { n: state.done.number })}</p>}
          <p>{state.done.must ? m.thanksMust : m.thanksHandle}</p>
        </div>
        {waitingLine}
        <button type="button" onClick={again} className="btn-secondary self-start">{m.another}</button>
      </div>
    );
  }

  return (
    <form key={round} onSubmit={send} aria-busy={pending} noValidate className="flex flex-col gap-4">
      {waitingLine}
      <div>
        <label htmlFor="case-text" className="label">{m.text}</label>
        <textarea id="case-text" name="text" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={5} className="field" aria-describedby="case-text-help" />
        <p id="case-text-help" className="pt-1.5 text-[13px] text-muted">{[m.textHelp, privacy?.note].filter(Boolean).join(" ")}</p>
        {privacy?.names && <NameGuard text={text} onReplace={setText} ignore={[name]} words={privacy.names} />}
      </div>
      <div className="card flex flex-col p-4">
        {/* Kortet ligger utanför fältgruppen: annars hamnar rubriken mitt på kortets kant. */}
        <fieldset className="flex flex-col">
          <legend className="sr-only">{m.must}</legend>
          <label className="flex min-h-12 cursor-pointer items-center gap-3">
            <input type="checkbox" name="serious" value="1" className="size-5 shrink-0 accent-brand" />
            <span>{m.serious}</span>
          </label>
          <label className="flex min-h-12 cursor-pointer items-center gap-3">
            <input type="checkbox" name="byStaff" value="1" className="size-5 shrink-0 accent-brand" />
            <span>{m.byStaff}</span>
          </label>
        </fieldset>
        <p className="pt-1 text-[13px] text-muted">{m.flagsHelp}</p>
      </div>
      {!qr && places.length > 0 && (
        <div className="sm:max-w-xs">
          <label htmlFor="case-place" className="label">{m.place}</label>
          <select id="case-place" name="placeId" defaultValue="" className="field">
            <option value="">{m.noPlace}</option>
            {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      )}
      {qr && (
        <div>
          <label htmlFor="case-name" className="label">{m.reporterName}</label>
          <input id="case-name" name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" className="field" aria-describedby="case-name-help" />
          <p id="case-name-help" className="pt-1.5 text-[13px] text-muted">{m.reporterHelp}</p>
        </div>
      )}
      {/* Fältet syns inte för människor. En robot som fyller i det får ett vanligt svar, men inget sparas. */}
      {qr && (
        <div aria-hidden="true" className="hidden">
          <label htmlFor="case-website">Website</label>
          <input id="case-website" name="website" tabIndex={-1} autoComplete="off" />
        </div>
      )}
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{pending ? m.sending : m.send}</button>
    </form>
  );
}
