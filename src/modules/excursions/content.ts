/**
 * Det ett branschpaket kan fylla modulen med (docs/moduler.md): vanliga risker på ett utflyktsmål, med ett
 * förslag på vad man gör, och punkterna i kontrollen före avfärd. Har paketet inget använder modulen sitt
 * eget innehåll (`defaults.ts`), som är skrivet för grupper med barn.
 */
import type { Text } from "@/core/modules";

/** En vanlig risk på ett utflyktsmål, och ett förslag på vad man gör. */
export type Hazard = { key: string; label: Text; tip: Text };
/** En punkt i kontrollen före avfärd. Allt ska vara bockat innan gruppen går. */
export type DepartCheck = { key: string; label: Text };

export type ExcursionsContent = { hazards: Hazard[]; checks: DepartCheck[] };

/** Fel i innehållet (tom lista = i ordning). Körs av paketens test och av modulens eget. */
export function contentProblems(c: ExcursionsContent): string[] {
  const out: string[] = [];
  const both = (t: Text) => !!t.sv.trim() && !!t.en.trim();
  if (c.hazards.length === 0 || c.hazards.length > 20) out.push("excursions: det ska finnas mellan en och tjugo risker.");
  if (c.checks.length === 0 || c.checks.length > 15) out.push("excursions: kontrollen före avfärd ska ha mellan en och femton punkter.");
  const seen = new Set<string>();
  const all: { key: string; label: Text; tip?: Text }[] = [...c.hazards, ...c.checks];
  for (const x of all) {
    // Nycklar som börjar med "egen-" är förskolans egna punkter.
    if (!/^[a-z][a-z0-9-]{1,40}$/.test(x.key) || x.key.startsWith("egen-") || seen.has(x.key)) out.push(`excursions: nyckeln går inte att använda eller finns två gånger (${x.key}).`);
    seen.add(x.key);
    if (!both(x.label) || (x.tip && !both(x.tip))) out.push(`excursions: ${x.key} saknar text på ett språk.`);
  }
  return out;
}
