/**
 * Det ett branschpaket kan fylla rapporterna med (docs/avvikelser.md): egna sorter av rapporter, t.ex.
 * *Ett barn har skadat sig* i en förskola. Varje sort har en rad i formuläret, och en kort lista över det
 * som ska göras efteråt (*Att göra*). Har paketet inga sorter är varje rapport en vanlig avvikelse.
 */
import type { Text } from "@/core/modules";

/** En punkt under Att göra på ärendets sida. Allt ska vara avbockat innan ärendet stängs. */
export type SortTodo = { key: string; label: Text; hint?: Text };

export type ReportSort = {
  /** Sparas på ärendet (Report.kind). Byts aldrig, och är unik bland alla paket. */
  key: string;
  /** Valet i formuläret, t.ex. "Ett barn har skadat sig". */
  label: Text;
  /** Sorten kort, i listor och i revisionsmappen, t.ex. "Barnolycka". */
  short: Text;
  /** En rad under valet. */
  hint: Text;
  /** Går det att skicka med bilder? Inte när rapporten handlar om ett barn. */
  photos: boolean;
  /** Ska ärendet bedömas för Arbetsmiljöverket? Inte barns olyckor: de anmäls inte dit. */
  av: boolean;
  /** Ärendet skrivs ut, namnen fylls i med penna och pappret låses in. */
  paper?: boolean;
  todo: SortTodo[];
};

export type ReportsContent = { sorts: ReportSort[] };

/** Sorterna som alltid finns. Ett paket får inte ha en sort med en sådan nyckel. */
export const BUILT_IN_KINDS = ["deviation", "complaint"];

/** Fel i innehållet (tom lista = i ordning). Körs av paketens test. */
export function contentProblems(c: ReportsContent): string[] {
  const out: string[] = [];
  const both = (t: Text) => !!t.sv.trim() && !!t.en.trim();
  if (c.sorts.length > 8) out.push("reports: högst åtta sorter.");
  const seen = new Set<string>();
  for (const s of c.sorts) {
    if (!/^[a-z][a-z0-9-]{1,40}$/.test(s.key) || BUILT_IN_KINDS.includes(s.key) || seen.has(s.key)) out.push(`reports: sortens nyckel går inte att använda eller finns två gånger (${s.key}).`);
    seen.add(s.key);
    if (!both(s.label) || !both(s.short) || !both(s.hint)) out.push(`reports: sorten ${s.key} saknar text på ett språk.`);
    if (s.todo.length > 6) out.push(`reports: sorten ${s.key} har fler än sex punkter under Att göra.`);
    const keys = new Set<string>();
    for (const t of s.todo) {
      if (!/^[a-z][a-z0-9-]{1,40}$/.test(t.key) || keys.has(t.key)) out.push(`reports: punktens nyckel går inte att använda eller finns två gånger (${s.key}: ${t.key}).`);
      keys.add(t.key);
      if (!both(t.label) || (t.hint && !both(t.hint))) out.push(`reports: punkten ${t.key} i sorten ${s.key} saknar text på ett språk.`);
    }
  }
  return out;
}
