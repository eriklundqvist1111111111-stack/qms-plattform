/**
 * Det ett branschpaket kan fylla utrustningsregistret med (docs/moduler.md). Har paketet inget använder
 * modulen sitt eget innehåll (`defaults.ts`).
 */
import type { Text } from "@/core/modules";

/**
 * Ett förslag på något som görs regelbundet. Det fyller i namnet och om utrustningen spärras. Intervallet
 * skriver företaget in själv: det står i tillverkarens anvisningar, i reglerna för utrustningen eller i
 * företagets eget beslut.
 */
export type CheckSuggestion = { key: string; name: Text; blocks?: boolean };

export type EquipmentContent = { checks: CheckSuggestion[] };

/** Fel i innehållet (tom lista = i ordning). Körs av paketens test och av modulens eget. */
export function contentProblems(c: EquipmentContent): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const x of c.checks) {
    if (!/^[a-z][a-z0-9-]{1,40}$/.test(x.key) || seen.has(x.key)) out.push(`equipment: nyckeln bland förslagen går inte att använda eller finns två gånger (${x.key}).`);
    seen.add(x.key);
    if (!x.name.sv.trim() || !x.name.en.trim() || x.name.sv.length > 80 || x.name.en.length > 80) out.push(`equipment: förslaget ${x.key} saknar namn på ett språk, eller är för långt.`);
  }
  return out;
}
