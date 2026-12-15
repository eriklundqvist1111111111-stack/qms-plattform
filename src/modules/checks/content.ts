/** Det ett branschpaket kan fylla kontrollerna med (docs/moduler.md). */
import type { Text } from "@/core/modules";
import { MAX_ITEMS, type Interval } from "./rules";

/** Ett förslag på en checklista. Den ansvariga väljer det när en ny checklista läggs in, och kan ändra allt. */
export type ChecklistTemplate = {
  /** Fast nyckel i adressen (/checks/new?template=…). */
  key: string;
  name: Text;
  note?: Text;
  interval: Interval;
  items: Text[];
};

export type ChecksContent = { templates: ChecklistTemplate[] };

/** Fel i paketets innehåll (tom lista = i ordning). Körs av paketens test. */
export function contentProblems(c: ChecksContent): string[] {
  const out: string[] = [];
  const keys = new Set<string>();
  for (const t of c.templates) {
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(t.key) || keys.has(t.key)) out.push(`checks: förslagets nyckel går inte att använda eller finns två gånger (${t.key}).`);
    keys.add(t.key);
    for (const text of [t.name, ...(t.note ? [t.note] : []), ...t.items]) if (!text.sv.trim() || !text.en.trim()) out.push(`checks: en text i ${t.key} saknas på svenska eller engelska.`);
    if (t.name.sv.length > 120 || t.name.en.length > 120) out.push(`checks: namnet på ${t.key} är för långt.`);
    if (t.items.length === 0 || t.items.length > MAX_ITEMS || t.items.some((i) => i.sv.length > 200 || i.en.length > 200)) out.push(`checks: ${t.key} ska ha 1–${MAX_ITEMS} punkter på högst 200 tecken.`);
  }
  return out;
}
