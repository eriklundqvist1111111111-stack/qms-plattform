"use client";

import { useEffect, useState } from "react";

/**
 * Säger till när ett fält är fullt. Webbläsaren stoppar tyst vid fältets längsta tillåtna text (`maxLength`),
 * också när man klistrar in: då såg det ut som att allt kom med. Den här raden visas när ett fält har nått sin
 * gräns, och försvinner när man lämnar fältet eller tar bort något. Gäller alla fält på sidan.
 */
export function MaxLengthHint({ text }: { text: string }) {
  const [max, setMax] = useState<number | null>(null);
  useEffect(() => {
    const check = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
      const full = el.maxLength > 0 && el.type !== "password" && el.value.length >= el.maxLength;
      setMax(full ? el.maxLength : null);
    };
    const clear = () => setMax(null);
    document.addEventListener("input", check);
    document.addEventListener("focusout", clear);
    return () => {
      document.removeEventListener("input", check);
      document.removeEventListener("focusout", clear);
    };
  }, []);
  if (max === null) return null;
  return (
    <p role="status" className="no-print shadow-float fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-2xl bg-warn-bg px-5 py-3 text-center text-sm font-semibold text-warn">
      {text.replace("{n}", String(max))}
    </p>
  );
}
