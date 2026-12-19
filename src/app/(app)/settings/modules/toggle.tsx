"use client";

import { useState, useTransition } from "react";
import { askModule, setModule, setModuleLevel } from "./actions";

/** Av/på-knappen för en modul. Lime när den är på; ordet säger läget. */
export function ModuleToggle({ moduleKey, on, label, words }: { moduleKey: string; on: boolean; label: string; words: { on: string; off: string; failed: string } }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        aria-busy={pending}
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(await setModule(moduleKey, !on).catch(() => words.failed));
          })
        }
        className={`min-h-12 min-w-16 rounded-full border px-4 font-semibold disabled:opacity-60 ${on ? "bg-fade shadow-brand on-fade border-transparent text-on-brand" : "border-control bg-card text-ink hover:bg-surface-2"}`}
      >
        {on ? words.on : words.off}
      </button>
      {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
    </div>
  );
}

/** Valet mellan nivåerna Enkel och Utökad för en modul (src/core/levels.ts). Ordet säger vad som gäller. */
export function LevelPicker({ moduleKey, level, name, words }: { moduleKey: string; level: "simple" | "extended"; name: string; words: { title: string; simple: string; extended: string; failed: string } }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div role="radiogroup" aria-label={`${words.title}: ${name}`} className="flex flex-wrap items-center gap-2">
      {(["simple", "extended"] as const).map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={level === l}
          aria-busy={pending}
          disabled={pending}
          onClick={() => {
            if (l !== level) start(async () => setError(await setModuleLevel(moduleKey, l).catch(() => words.failed)));
          }}
          className={`min-h-12 rounded-full border px-5 font-semibold disabled:opacity-60 ${level === l ? "border-transparent bg-brand text-on-brand" : "border-control bg-card text-ink"}`}
        >
          {words[l]}
        </button>
      ))}
      {error && <p role="alert" className="basis-full text-sm font-semibold text-danger">{error}</p>}
    </div>
  );
}

/** Frågar ägaren om en modul, eller nivån Utökad, som inte ingår i avtalet. Svaret står under knappen. */
export function AskButton({ moduleKey, extended = false, label, failed }: { moduleKey: string; extended?: boolean; label: string; failed: string }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ text: string; ok: boolean } | null>(null);
  return (
    <div className="flex flex-col items-start gap-2">
      {!result?.ok && (
        <button type="button" aria-busy={pending} disabled={pending} onClick={() => start(async () => setResult(await askModule(moduleKey, extended).catch(() => ({ text: failed, ok: false }))))} className="btn-secondary">
          {label}
        </button>
      )}
      {result && <p role={result.ok ? "status" : "alert"} className={`text-sm font-semibold ${result.ok ? "text-ok" : "text-danger"}`}>{result.text}</p>}
    </div>
  );
}
