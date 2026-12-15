/**
 * Det ett branschpaket kan fylla loggarna med (docs/moduler.md): sorter av mätpunkter med gränser, och vad
 * man kan ha gjort när ett värde är utanför gränsen. Har paketet inget använder modulen sitt eget innehåll
 * (`defaults.ts`).
 */
import type { Text } from "@/core/modules";

export const EVERY = ["twice", "daily", "weekly", "monthly", "none"] as const;
export type Every = (typeof EVERY)[number];

/**
 * En sort av mätpunkt, som fyller i enheten, gränsen och hur ofta. Med `strict` är gränsen en regel (t.ex.
 * för livsmedel): företaget får välja en strängare gräns, men aldrig en mildare. `handled` är vad man kan ha
 * gjort när värdet är utanför gränsen; utan egna gäller innehållets gemensamma.
 */
export type LogKind = { key: string; name: Text; measure: string; min?: number; max?: number; strict?: boolean; every?: Every; handled?: Text[] };

export type LogsContent = { kinds: LogKind[]; handled: Text[] };

/** Vad man kan ha gjort, för en sort: sortens egna, annars de gemensamma. */
export function handledFor(c: LogsContent, kind: string): Text[] {
  return c.kinds.find((k) => k.key === kind)?.handled ?? c.handled;
}

/** Fel i innehållet (tom lista = i ordning). Körs av paketens test och av modulens eget. */
export function contentProblems(c: LogsContent): string[] {
  const out: string[] = [];
  const both = (t: Text, max: number) => t.sv.trim() !== "" && t.en.trim() !== "" && t.sv.length <= max && t.en.length <= max;
  const options = (list: Text[], where: string) => {
    if (list.length === 0 || list.length > 8) out.push(`logs: ${where} ska ha mellan ett och åtta val för vad som gjordes.`);
    if (list.some((t) => !both(t, 80))) out.push(`logs: ${where} har ett val som saknar text på ett språk, eller är för långt.`);
  };
  options(c.handled, "innehållet");
  const seen = new Set<string>();
  for (const k of c.kinds) {
    if (!/^[a-z][a-z0-9-]{1,40}$/.test(k.key) || seen.has(k.key)) out.push(`logs: sortens nyckel går inte att använda eller finns två gånger (${k.key}).`);
    seen.add(k.key);
    if (!both(k.name, 60)) out.push(`logs: sorten ${k.key} saknar namn på ett språk, eller är för långt.`);
    if (k.measure.length > 12) out.push(`logs: sorten ${k.key} har en för lång enhet.`);
    if (k.min !== undefined && k.max !== undefined && k.min > k.max) out.push(`logs: sorten ${k.key} har en lägsta gräns över den högsta.`);
    // En regel behöver en gräns att vara sträng mot.
    if (k.strict && k.min === undefined && k.max === undefined) out.push(`logs: sorten ${k.key} är en regel men saknar gräns.`);
    if (k.every && !(EVERY as readonly string[]).includes(k.every)) out.push(`logs: sorten ${k.key} har ett okänt hur ofta.`);
    if (k.handled) options(k.handled, `sorten ${k.key}`);
  }
  return out;
}
