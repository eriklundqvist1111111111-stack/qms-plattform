"use client";

import { useState, useTransition, type FormEvent } from "react";
import { NameGuard } from "@/components/name-guard";
import { fmt } from "@/core/i18n";
import type { PrivacyWords } from "@/packs/privacy-for";
import type { ExcursionsMessages } from "./messages";
import { countProblem } from "./rules";

type Props = {
  m: ExcursionsMessages;
  /** Hur många barn som gick. */
  group: number;
  /** Paketets regler om personuppgifter: raden vid förklaringen, och spärren mot barns namn. */
  privacy: PrivacyWords | null;
  /** Sparar hemkomsten: svarar med ett fel, eller null när det gick bra. */
  send: (form: FormData) => Promise<string | null>;
  onDone?: (returned: number) => void;
};

/**
 * Vid hemkomst: hur många barn som räknades. Stämmer inte antalet måste det förklaras, och sidan påminner
 * om rutinen för försvunnet barn. Används i appen och bakom platsens QR-kod.
 */
export function ReturnForm({ m, group, privacy, send, onDone }: Props) {
  const [returned, setReturned] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const n = Number(returned);
  const counted = returned.trim() !== "" && Number.isInteger(n) && n >= 0;
  const differs = counted && n !== group;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!counted) return setError(m.errReturned);
    if (countProblem(group, n, note)) return setError(fmt(m.errCountNote, { children: group, returned: n }));
    const form = new FormData(e.currentTarget);
    setError(null);
    start(async () => {
      try {
        const err = await send(form);
        if (err) setError(err);
        else onDone?.(n);
      } catch {
        setError(m.errOffline);
      }
    });
  }

  return (
    <form onSubmit={submit} aria-busy={pending} noValidate className="flex flex-col gap-4">
      <div className="max-w-xs">
        <label htmlFor="ex-returned" className="label">{m.returned}</label>
        <input id="ex-returned" name="returned" value={returned} onChange={(e) => setReturned(e.target.value)} inputMode="numeric" maxLength={3} autoComplete="off" className="field" />
      </div>
      {differs && (
        <div>
          <label htmlFor="ex-note" className="label">{m.note}</label>
          <textarea id="ex-note" name="note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} className="field leading-relaxed" />
          <p className="pt-1.5 text-[13px] text-muted">{[m.noteHelp, privacy?.note].filter(Boolean).join(" ")}</p>
          {privacy?.names && <NameGuard text={note} onReplace={setNote} words={privacy.names} />}
        </div>
      )}
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <button type="submit" disabled={pending} className="btn-primary self-start">{pending ? m.saving : m.returnSave}</button>
    </form>
  );
}
