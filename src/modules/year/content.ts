/** Det ett branschpaket kan fylla Året med (docs/moduler.md). */
import type { Text } from "@/core/modules";

export type YearContent = {
  /** Namn som fältet föreslår när en ny aktivitet läggs in. Inget läggs in av sig självt. */
  suggestions: Text[];
};

/** Fel i paketets innehåll (tom lista = i ordning). Körs av paketens test. */
export function contentProblems(c: YearContent): string[] {
  return c.suggestions.some((t) => !t.sv.trim() || !t.en.trim() || t.sv.length > 200 || t.en.length > 200) ? ["year: ett förslag saknas på ett språk eller är för långt."] : [];
}
