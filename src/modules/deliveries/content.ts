/**
 * Det ett branschpaket kan fylla leveranserna med (docs/moduler.md): det som mäts när en leverans kommer,
 * med gränser, och frågorna som ska besvaras. Har paketet inget använder modulen sitt eget innehåll
 * (`defaults.ts`).
 */
import type { Text } from "@/core/modules";

/**
 * Något som mäts vid leveransen, t.ex. kylvarornas temperatur. Ett tomt fält betyder att det inte kom några
 * sådana varor. `help` står under fältet.
 */
export type DeliveryReading = { key: string; label: Text; measure: string; min?: number; max?: number; help?: Text };

/** En fråga som besvaras med ja eller nej, skriven så att ja är i ordning. */
export type DeliveryCheck = { key: string; text: Text };

export type DeliveriesContent = { readings: DeliveryReading[]; checks: DeliveryCheck[] };

/** Fel i innehållet (tom lista = i ordning). Körs av paketens test och av modulens eget. */
export function contentProblems(c: DeliveriesContent): string[] {
  const out: string[] = [];
  const both = (t: Text, max: number) => t.sv.trim() !== "" && t.en.trim() !== "" && t.sv.length <= max && t.en.length <= max;
  if (c.checks.length === 0 || c.checks.length > 6) out.push("deliveries: innehållet ska ha mellan en och sex frågor.");
  if (c.readings.length > 4) out.push("deliveries: innehållet får ha högst fyra mätvärden.");
  const seen = new Set<string>();
  const key = (k: string) => {
    if (!/^[a-z][a-z0-9-]{1,40}$/.test(k) || seen.has(k)) out.push(`deliveries: nyckeln går inte att använda eller finns två gånger (${k}).`);
    seen.add(k);
  };
  for (const r of c.readings) {
    key(r.key);
    if (!both(r.label, 40)) out.push(`deliveries: mätvärdet ${r.key} saknar namn på ett språk, eller är för långt.`);
    if (r.measure.length > 12) out.push(`deliveries: mätvärdet ${r.key} har en för lång enhet.`);
    if (r.min === undefined && r.max === undefined) out.push(`deliveries: mätvärdet ${r.key} saknar gräns.`);
    if (r.min !== undefined && r.max !== undefined && r.min > r.max) out.push(`deliveries: mätvärdet ${r.key} har en lägsta gräns över den högsta.`);
    if (r.help && !both(r.help, 160)) out.push(`deliveries: mätvärdet ${r.key} har en hjälptext som saknas på ett språk, eller är för lång.`);
  }
  for (const q of c.checks) {
    key(q.key);
    if (!both(q.text, 120)) out.push(`deliveries: frågan ${q.key} saknar text på ett språk, eller är för lång.`);
    if (!q.text.sv.trim().endsWith("?") || !q.text.en.trim().endsWith("?")) out.push(`deliveries: frågan ${q.key} ska sluta med ett frågetecken.`);
  }
  return out;
}
