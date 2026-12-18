"use client";

import { useActionState } from "react";
import { restoreItem, type RestoreState } from "./actions";

/** Knappen som lägger tillbaka en rad ur papperskorgen. */
export function RestoreButton({ kind, id, label, name }: { kind: string; id: string; label: string; name: string }) {
  const [state, action, pending] = useActionState<RestoreState, FormData>(restoreItem.bind(null, kind, id), { error: null });
  return (
    <form action={action} aria-busy={pending} className="flex flex-col items-start gap-1">
      <button type="submit" disabled={pending} aria-label={name} className="btn-secondary">{label}</button>
      {state.error && <p role="alert" className="text-sm font-semibold text-danger">{state.error}</p>}
    </form>
  );
}
