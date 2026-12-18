"use client";

import { useEffect } from "react";

/** Svaret från en serveråtgärd: felet som text, och vilket fält (name) det gäller, om det gäller ett. */
export type FieldState = { error: string | null; field?: string };

/**
 * Felet vid fältet det gäller, i stället för nere vid knappen. Läggs under fältet med samma `name`. När felet
 * visas får fältet fokus och märks som fel för skärmläsare. `id` är fältets id.
 */
export function FieldError({ state, name, id }: { state: FieldState; name: string; id: string }) {
  const shown = !!state.error && state.field === name;
  useEffect(() => {
    if (!shown) return;
    const el = document.getElementById(id);
    if (!el) return;
    el.setAttribute("aria-invalid", "true");
    el.setAttribute("aria-errormessage", `${id}-error`);
    el.focus();
    return () => {
      el.removeAttribute("aria-invalid");
      el.removeAttribute("aria-errormessage");
    };
  }, [shown, id, state]);
  return shown ? <p id={`${id}-error`} role="alert" className="pt-1.5 font-semibold text-danger">{state.error}</p> : null;
}
