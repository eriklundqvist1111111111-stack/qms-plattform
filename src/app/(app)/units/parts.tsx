"use client";

import { useState, useTransition } from "react";
import { switchUnit } from "./actions";

/** Knappen som byter till en annan av personens enheter. */
export function SwitchButton({ userId, label, primary = false }: { userId: string; label: string; primary?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="flex flex-col items-start gap-1">
      <button type="button" disabled={pending} aria-busy={pending} onClick={() => start(async () => setError(await switchUnit(userId)))} className={primary ? "btn-primary" : "btn-secondary"}>{label}</button>
      {error && <span role="alert" className="text-sm font-semibold text-danger">{error}</span>}
    </span>
  );
}
