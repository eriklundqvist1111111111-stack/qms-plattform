"use client";

import { useState } from "react";

/**
 * Ett formulär som fälls ut. Det står kvar som användaren lämnade det när sidan läses om efter en sparning,
 * så att flera rader kan läggas in i rad. (`<details open>` som styrs från servern fälls annars ihop när
 * värdet ändras.)
 */
export function Fold({ summary, startOpen = false, small = false, children }: { summary: string; startOpen?: boolean; small?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className={small ? "rounded-2xl bg-surface-2 px-4" : undefined}>
      <summary className={`flex min-h-12 cursor-pointer items-center font-semibold text-brand-text ${small ? "text-sm" : ""}`}>{summary}</summary>
      {children}
    </details>
  );
}
