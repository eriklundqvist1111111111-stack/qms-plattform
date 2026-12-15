/**
 * Det ett branschpaket kan fylla kompetensregistret med (docs/moduler.md). Har paketet inget använder
 * modulen sitt eget innehåll (`defaults.ts`).
 */
import type { Text } from "@/core/modules";

/** Ett förslag på en kompetens. Den ansvariga väljer det och kan ändra allt innan det sparas. */
export type SkillSuggestion = { key: string; name: Text; months: number | null; forAll?: boolean };
/** En punkt i introduktionen för en ny medarbetare. */
export type IntroPoint = { key: string; text: Text };

export type CompetenceContent = { skills: SkillSuggestion[]; intro: IntroPoint[] };

/** Fel i innehållet (tom lista = i ordning). Körs av paketens test och av modulens eget. */
export function contentProblems(c: CompetenceContent): string[] {
  const out: string[] = [];
  const check = (what: string, list: { key: string }[]) => {
    const seen = new Set<string>();
    for (const x of list) {
      if (!/^[a-z][a-z0-9-]{1,40}$/.test(x.key) || seen.has(x.key)) out.push(`competence: nyckeln bland ${what} går inte att använda eller finns två gånger (${x.key}).`);
      seen.add(x.key);
    }
  };
  check("förslagen", c.skills);
  check("introduktionens punkter", c.intro);
  if (c.intro.length === 0) out.push("competence: introduktionens punkter saknas.");
  for (const s of c.skills) {
    if (!s.name.sv.trim() || !s.name.en.trim() || s.name.sv.length > 120 || s.name.en.length > 120) out.push(`competence: förslaget ${s.key} saknar namn på ett språk, eller är för långt.`);
    if (s.months !== null && (!Number.isInteger(s.months) || s.months < 1 || s.months > 120)) out.push(`competence: förslaget ${s.key} ska gälla 1–120 månader, eller tills vidare.`);
  }
  for (const p of c.intro) if (!p.text.sv.trim() || !p.text.en.trim()) out.push(`competence: punkten ${p.key} saknar text på ett språk.`);
  return out;
}
