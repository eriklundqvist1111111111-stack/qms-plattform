"use client";

import { useState, useTransition } from "react";
import { setModule } from "./actions";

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
        className={`min-h-12 min-w-16 rounded-full border px-4 font-semibold disabled:opacity-60 ${on ? "border-brand bg-brand text-on-brand hover:bg-brand-pressed" : "border-control bg-surface text-ink hover:bg-sunken"}`}
      >
        {on ? words.on : words.off}
      </button>
      {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
    </div>
  );
}
