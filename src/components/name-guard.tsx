"use client";

import { useEffect, useState } from "react";
import { fmt } from "@/core/i18n";
import { findNames, nameWords, replaceNames, replacementText } from "@/core/name-guard";

export type NameGuardWords = { word: string; ask: string; found: string; replace: string };

/**
 * Varnar när något i texten ser ut som ett förnamn, och kan byta det mot "barn A" (docs/grunden.md).
 * Varningen visas när personen har slutat skriva en kort stund, så att den inte blinkar mitt i ett ord.
 * Det är en varning, inte ett stopp. `ignore` är namn som får stå, t.ex. den som rapporterar.
 */
export function NameGuard({ text, onReplace, ignore = [], words }: { text: string; onReplace: (next: string) => void; ignore?: string[]; words: NameGuardWords }) {
  const [checked, setChecked] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setChecked(text), 600);
    return () => clearTimeout(timer);
  }, [text]);
  const hits = findNames(checked, ignore);
  // Texten har ändrats sedan den kontrollerades: vänta tills personen har skrivit klart.
  if (hits.length === 0 || checked !== text) return null;
  const names = nameWords(hits).map((n) => `”${n}”`).join(", ");
  return (
    <div role="status" className="mt-2 flex flex-col gap-2 rounded-2xl bg-warn-bg px-4 py-3 text-warn">
      <p className="text-sm font-semibold">{fmt(words.found, { names })} {words.ask}</p>
      <button type="button" onClick={() => onReplace(replaceNames(text, words.word, hits))} className="btn-secondary self-start">
        {fmt(words.replace, { to: replacementText(text, words.word, hits) })}
      </button>
    </div>
  );
}
