/**
 * Det ett branschpaket kan fylla arbetsmiljömodulen med (docs/moduler.md). Har paketet inget använder
 * modulen sitt eget innehåll (`defaults.ts`): reglerna om systematiskt arbetsmiljöarbete är desamma för alla.
 */
import type { Text } from "@/core/modules";

/** En del av policyn, med ett förslag på text som företaget ändrar. */
export type PolicyPart = { key: string; title: Text; hint: Text; template: Text };
/** En uppgift som kan fördelas till någon. */
export type TaskOption = { key: string; label: Text };
/** En punkt i den årliga uppföljningen, skriven så att OK betyder att det fungerar. `action`: åtgärden vid en brist. */
export type ReviewPoint = { key: string; text: Text; action: Text };

export type WorkEnvContent = { policy: PolicyPart[]; tasks: TaskOption[]; review: ReviewPoint[] };

/** Fel i innehållet (tom lista = i ordning). Körs av paketens test och av modulens eget. */
export function contentProblems(c: WorkEnvContent): string[] {
  const out: string[] = [];
  const both = (t: Text) => !!t.sv.trim() && !!t.en.trim();
  const keys = (what: string, list: { key: string }[]) => {
    const seen = new Set<string>();
    for (const x of list) {
      if (!/^[a-z][a-z0-9-]{1,40}$/.test(x.key) || seen.has(x.key)) out.push(`workenv: nyckeln bland ${what} går inte att använda eller finns två gånger (${x.key}).`);
      seen.add(x.key);
    }
    if (list.length === 0) out.push(`workenv: ${what} saknas.`);
  };
  keys("policyns delar", c.policy);
  keys("uppgifterna", c.tasks);
  keys("uppföljningens punkter", c.review);
  for (const p of c.policy) if (!both(p.title) || !both(p.hint) || !both(p.template)) out.push(`workenv: policyns del ${p.key} saknar text på ett språk.`);
  for (const t of c.tasks) if (!both(t.label)) out.push(`workenv: uppgiften ${t.key} saknar text på ett språk.`);
  for (const r of c.review) {
    if (!both(r.text) || !both(r.action)) out.push(`workenv: punkten ${r.key} saknar text på ett språk.`);
    if (r.action.sv.length > 200 || r.action.en.length > 200) out.push(`workenv: åtgärden i ${r.key} är för lång för handlingsplanen.`);
  }
  return out;
}
