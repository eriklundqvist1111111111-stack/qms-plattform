"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { fmt } from "@/core/i18n";
import type { CompetenceMessages } from "./messages";

/** Mobilen minns namnet mellan gångerna, som på de andra sidorna utan inloggning. */
const NAME_KEY = "qms-reporter-name";

type Props = { m: CompetenceMessages; code: string; points: { key: string; label: string }[] };

/**
 * Introduktionen bakom platsens QR-kod: den som är ny bockar av alla punkter och skriver sitt namn.
 * Punkterna kommer från servern: formuläret skickar bara vilka som är bockade.
 */
export function IntroForm({ m, code, points }: Props) {
  const [done, setDone] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [thanks, setThanks] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    try {
      setName(localStorage.getItem(NAME_KEY) ?? "");
    } catch {
      // Går det inte att läsa i mobilen (t.ex. privat läge) är fältet tomt.
    }
  }, []);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (done.length < points.length) return setError(m.errQrChecks);
    const who = name.trim();
    if (who.length < 2) return setError(m.errQrName);
    const form = new FormData(e.currentTarget);
    form.set("code", code);
    setError(null);
    start(async () => {
      try {
        const res = await fetch("/api/intro", { method: "POST", body: form });
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) return setError(body.error ?? m.errSave);
        try {
          localStorage.setItem(NAME_KEY, who);
        } catch {
          // Namnet behöver inte gå att spara i mobilen.
        }
        setThanks(who);
      } catch {
        setError(m.errQrOffline);
      }
    });
  }

  if (thanks) {
    return (
      <div role="status" className="flex flex-col gap-1 rounded-2xl bg-ok-bg p-5 text-ok">
        <p className="text-xl font-semibold">{fmt(m.qrThanks, { name: thanks })}</p>
        <p>{m.qrThanksHelp}</p>
      </div>
    );
  }

  const tick = (key: string, on: boolean) => setDone((d) => (on ? [...d.filter((k) => k !== key), key] : d.filter((k) => k !== key)));

  return (
    <form onSubmit={submit} aria-busy={pending} noValidate className="flex flex-col gap-5">
      <div className="card flex flex-col p-4">
        {/* Kortet ligger utanför fältgruppen: annars hamnar rubriken mitt på kortets kant. */}
        <fieldset className="flex flex-col">
          <legend className="pb-1 font-semibold">{m.qrPoints}</legend>
          {points.map((p) => (
            <label key={p.key} className="flex min-h-12 cursor-pointer items-center gap-3 py-1">
              <input type="checkbox" name="checks" value={p.key} checked={done.includes(p.key)} onChange={(e) => tick(p.key, e.target.checked)} className="size-5 shrink-0 accent-brand" />
              <span>{p.label}</span>
            </label>
          ))}
        </fieldset>
        <p aria-live="polite" className="pt-1 text-sm text-muted">{fmt(m.qrCount, { done: done.length, n: points.length })}</p>
      </div>
      <div>
        <label htmlFor="intro-name" className="label">{m.qrName}</label>
        <input id="intro-name" name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" className="field" aria-describedby="intro-name-help" />
        <p id="intro-name-help" className="pt-1.5 text-[13px] text-muted">{m.qrNameHelp}</p>
      </div>
      {/* Fältet syns inte för människor. En robot som fyller i det får ett vanligt svar, men inget sparas. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="intro-website">Website</label>
        <input id="intro-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <button type="submit" disabled={pending} className="btn-primary">{pending ? m.qrSending : m.qrSend}</button>
    </form>
  );
}
