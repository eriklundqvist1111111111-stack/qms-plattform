/** Det ett branschpaket kan fylla riskbedömningen med (docs/moduler.md). */
import type { Text } from "@/core/modules";

export type RiskQuestion = {
  /** Fast nyckel, sparas i databasen: "område.fråga". Byts aldrig på en fråga som är i bruk. */
  key: string;
  /** Skriven så att Ja betyder att det är bra. */
  text: Text;
  /** Förslag på åtgärd vid Nej. */
  action: Text;
};

export type RiskArea = { slug: string; name: Text; intro: Text; questions: RiskQuestion[] };

export type RisksContent = { areas: RiskArea[] };

/** Fel i paketets innehåll (tom lista = i ordning). Körs av paketens test. */
export function contentProblems(c: RisksContent): string[] {
  const out: string[] = [];
  const slugs = new Set<string>();
  const keys = new Set<string>();
  const both = (t: Text) => !!t.sv.trim() && !!t.en.trim();
  for (const a of c.areas) {
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(a.slug) || slugs.has(a.slug)) out.push(`risks: områdets adress går inte att använda eller finns två gånger (${a.slug}).`);
    slugs.add(a.slug);
    // Adresserna under /risks som modulen själv använder.
    if (a.slug === "print") out.push("risks: ett område får inte heta print.");
    if (!both(a.name) || !both(a.intro)) out.push(`risks: ${a.slug} saknar namn eller inledning på ett språk.`);
    if (a.questions.length === 0) out.push(`risks: ${a.slug} har inga frågor.`);
    for (const q of a.questions) {
      if (!/^[a-z][a-z0-9-]*\.[a-z0-9-]+$/.test(q.key) || q.key.length > 80 || keys.has(q.key)) out.push(`risks: nyckeln går inte att använda eller finns två gånger (${q.key}).`);
      keys.add(q.key);
      if (!both(q.text) || !both(q.action)) out.push(`risks: ${q.key} saknar fråga eller åtgärd på ett språk.`);
      if (q.action.sv.length > 200 || q.action.en.length > 200) out.push(`risks: åtgärden i ${q.key} är för lång för handlingsplanen.`);
    }
  }
  return out;
}
