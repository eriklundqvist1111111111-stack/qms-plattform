"use client";

import { useState, useTransition } from "react";
import type { Level } from "@/core/access";
import { setAccess } from "./actions";

/** Valet av nivå för en roll i en modul. Sparas direkt. */
export function LevelSelect({ role, moduleKey, value, label, options, failed }: { role: string; moduleKey: string; value: Level; label: string; options: { value: Level; label: string }[]; failed: string }) {
  const [level, setLevel] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="flex flex-col gap-1">
      <select
        aria-label={label} aria-busy={pending} value={level} disabled={pending} className="field min-w-28 py-2"
        onChange={(e) => {
          const next = e.target.value as Level;
          const before = level;
          setLevel(next);
          start(async () => {
            const err = await setAccess(role, moduleKey, next).catch(() => failed);
            setError(err);
            if (err) setLevel(before);
          });
        }}
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <span role="alert" className="text-sm font-semibold text-danger">{error}</span>}
    </span>
  );
}
