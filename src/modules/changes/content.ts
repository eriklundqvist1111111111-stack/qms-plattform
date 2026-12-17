/**
 * Det ett branschpaket kan fylla ändringshanteringen med (docs/moduler.md): frågorna i bedömningen. Har
 * paketet inget använder modulen sitt eget innehåll (`defaults.ts`).
 */
import type { Text } from "@/core/modules";

/** En fråga om vad ändringen påverkar. Ett Ja ska ha en rad om vad som behöver göras, och blir en åtgärd. */
export type ImpactQuestion = { key: string; label: Text; help: Text };

export type ChangesContent = { questions: ImpactQuestion[] };

/** Fel i innehållet (tom lista = i ordning). Körs av paketens test och av modulens eget. */
export function contentProblems(c: ChangesContent): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  if (c.questions.length === 0 || c.questions.length > 12) out.push("changes: bedömningen ska ha mellan en och tolv frågor.");
  for (const q of c.questions) {
    if (!/^[a-z][a-z0-9-]{1,40}$/.test(q.key) || seen.has(q.key)) out.push(`changes: frågans nyckel går inte att använda eller finns två gånger (${q.key}).`);
    seen.add(q.key);
    if (!q.label.sv.trim() || !q.label.en.trim() || !q.help.sv.trim() || !q.help.en.trim()) out.push(`changes: frågan ${q.key} saknar text på ett språk.`);
  }
  return out;
}
