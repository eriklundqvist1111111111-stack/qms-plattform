"use client";

import { useEffect, useRef, useState } from "react";
import { NameGuard, type NameGuardWords } from "@/components/name-guard";

type Props = {
  id: string;
  name: string;
  initial?: string;
  /** Antal rader. Utan rader blir det ett fält på en rad. */
  rows?: number;
  max: number;
  required?: boolean;
  /** Spärren mot namn, om företagets paket har den (i en förskola: barns namn). Annars ett vanligt fält. */
  names: NameGuardWords | null | undefined;
};

/**
 * Ett textfält med spärren mot namn (docs/forskola.md): varnar när något ser ut som ett förnamn, och kan
 * byta det mot "barn A". Fältet töms när formuläret återställs, som ett vanligt fält.
 */
export function GuardedField({ id, name, initial = "", rows, max, required, names }: Props) {
  const [text, setText] = useState(initial);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const reset = () => setText(initial);
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [initial]);
  const common = { id, name, value: text, required, maxLength: max, className: "field", onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setText(e.target.value) };
  return (
    <>
      {rows ? <textarea ref={ref} rows={rows} {...common} /> : <input ref={ref} {...common} />}
      {names && <NameGuard text={text} onReplace={setText} words={names} />}
    </>
  );
}
