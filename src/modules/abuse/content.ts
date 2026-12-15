/**
 * Det ett branschpaket kan fylla modulen med (docs/moduler.md): delarna i planen mot kränkande behandling,
 * med förslag på text. Har paketet inget använder modulen sitt eget innehåll (`defaults.ts`): skollagens
 * regler är desamma för alla som har modulen.
 */
import type { Text } from "@/core/modules";

/** En del av planen, med ett förslag på text som förskolan ändrar. */
export type PlanPart = { key: string; title: Text; hint: Text; template: Text };

export type AbuseContent = { plan: PlanPart[] };

/** Fel i innehållet (tom lista = i ordning). Körs av paketens test och av modulens eget. */
export function contentProblems(c: AbuseContent): string[] {
  const out: string[] = [];
  const both = (t: Text) => !!t.sv.trim() && !!t.en.trim();
  if (c.plan.length === 0 || c.plan.length > 10) out.push("abuse: planen ska ha mellan en och tio delar.");
  const seen = new Set<string>();
  for (const p of c.plan) {
    if (!/^[a-z][a-z0-9-]{1,40}$/.test(p.key) || seen.has(p.key)) out.push(`abuse: nyckeln går inte att använda eller finns två gånger (${p.key}).`);
    seen.add(p.key);
    if (!both(p.title) || !both(p.hint) || !both(p.template)) out.push(`abuse: planens del ${p.key} saknar text på ett språk.`);
  }
  return out;
}
