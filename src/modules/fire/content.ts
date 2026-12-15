/**
 * Det ett branschpaket kan fylla brandskyddet med (docs/moduler.md). Har paketet inget använder modulen
 * sitt eget innehåll (`defaults.ts`).
 */
import type { Text } from "@/core/modules";

export type FireContent = {
  /** Förslag på regler för det som kan orsaka brand. Företaget ändrar texten. */
  rules: Text;
  /** Det som bockas av vid en utrymningsövning, skrivet så att en bock betyder att det fungerade. */
  drill: { key: string; label: Text }[];
};

/** Fel i innehållet (tom lista = i ordning). Körs av paketens test och av modulens eget. */
export function contentProblems(c: FireContent): string[] {
  const out: string[] = [];
  if (!c.rules.sv.trim() || !c.rules.en.trim()) out.push("fire: förslaget på regler saknas på ett språk.");
  if (c.drill.length === 0) out.push("fire: övningens punkter saknas.");
  const seen = new Set<string>();
  for (const d of c.drill) {
    if (!/^[a-z][a-z0-9-]{1,40}$/.test(d.key) || seen.has(d.key)) out.push(`fire: nyckeln går inte att använda eller finns två gånger (${d.key}).`);
    seen.add(d.key);
    if (!d.label.sv.trim() || !d.label.en.trim()) out.push(`fire: punkten ${d.key} saknar text på ett språk.`);
  }
  return out;
}
