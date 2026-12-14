/** Det ett branschpaket kan fylla dokumentmodulen med (docs/moduler.md). */
import type { Text } from "@/core/modules";

export type DocumentsContent = {
  /** Områdena och typerna ett nytt företag börjar med. Går att ändra under Områden och typer. */
  areas: Text[];
  types: Text[];
};

/** Fel i paketets innehåll (tom lista = i ordning). Körs av paketens test. */
export function contentProblems(c: DocumentsContent): string[] {
  const out: string[] = [];
  for (const [what, list] of [["områden", c.areas], ["typer", c.types]] as const) {
    if (list.length === 0) out.push(`documents: paketet har inga ${what}.`);
    for (const t of list) if (!t.sv.trim() || !t.en.trim() || t.sv.length > 60 || t.en.length > 60) out.push(`documents: ett namn bland ${what} saknas på ett språk eller är för långt.`);
    for (const lang of ["sv", "en"] as const) if (new Set(list.map((t) => t[lang].toLowerCase())).size !== list.length) out.push(`documents: samma namn finns två gånger bland ${what}.`);
  }
  return out;
}
