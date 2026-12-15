/**
 * Det ett branschpaket kan fylla leverantörsregistret med (docs/moduler.md). Har paketet inget använder
 * modulen sitt eget innehåll (`defaults.ts`).
 */
import type { Text } from "@/core/modules";

/** Ett förslag på ett intyg eller avtal. Det fyller bara i namnet: slutdatumet står på intyget. */
export type CertSuggestion = { key: string; name: Text };
/** En punkt i bedömningen. Den bockas av när den fungerar. */
export type ReviewPoint = { key: string; label: Text };

export type SuppliersContent = { certs: CertSuggestion[]; review: ReviewPoint[] };

/** Fel i innehållet (tom lista = i ordning). Körs av paketens test och av modulens eget. */
export function contentProblems(c: SuppliersContent): string[] {
  const out: string[] = [];
  const check = (what: string, list: { key: string }[]) => {
    const seen = new Set<string>();
    for (const x of list) {
      if (!/^[a-z][a-z0-9-]{1,40}$/.test(x.key) || seen.has(x.key)) out.push(`suppliers: nyckeln bland ${what} går inte att använda eller finns två gånger (${x.key}).`);
      seen.add(x.key);
    }
  };
  check("förslagen", c.certs);
  check("bedömningens punkter", c.review);
  if (c.review.length === 0) out.push("suppliers: bedömningens punkter saknas.");
  for (const s of c.certs) if (!s.name.sv.trim() || !s.name.en.trim() || s.name.sv.length > 120 || s.name.en.length > 120) out.push(`suppliers: förslaget ${s.key} saknar namn på ett språk, eller är för långt.`);
  for (const p of c.review) if (!p.label.sv.trim() || !p.label.en.trim()) out.push(`suppliers: punkten ${p.key} saknar text på ett språk.`);
  return out;
}
