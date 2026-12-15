/**
 * Det ett branschpaket kan fylla krisplanen med (docs/moduler.md): rutinerna steg för steg, förslag på vilka
 * som ska stå i telefonlistan, och en rad om vilka nummer som inte hör hemma där. Har paketet inget
 * använder modulen sitt eget innehåll (`defaults.ts`).
 */
import type { Text } from "@/core/modules";

/** En rutin: vad som har hänt, och vad man gör, steg för steg. Stegen är förslag som enheten kan skriva om. */
export type CrisisRoutine = { key: string; title: Text; steps: Text[] };

export type CrisisContent = { routines: CrisisRoutine[]; contacts: Text[]; privacy: Text };

/** Fel i innehållet (tom lista = i ordning). Körs av paketens test och av modulens eget. */
export function contentProblems(c: CrisisContent): string[] {
  const out: string[] = [];
  const both = (t: Text, max: number) => t.sv.trim() !== "" && t.en.trim() !== "" && t.sv.length <= max && t.en.length <= max;
  if (c.routines.length === 0 || c.routines.length > 10) out.push("crisis: innehållet ska ha mellan en och tio rutiner.");
  if (c.contacts.length > 12 || c.contacts.some((t) => !both(t, 60))) out.push("crisis: förslagen till telefonlistan är för många, eller saknar text på ett språk.");
  if (!both(c.privacy, 160)) out.push("crisis: raden om vilka nummer som inte ska sparas saknas på ett språk, eller är för lång.");
  const seen = new Set<string>();
  for (const r of c.routines) {
    if (!/^[a-z][a-z0-9-]{1,40}$/.test(r.key) || seen.has(r.key)) out.push(`crisis: rutinens nyckel går inte att använda eller finns två gånger (${r.key}).`);
    seen.add(r.key);
    if (!both(r.title, 60)) out.push(`crisis: rutinen ${r.key} saknar rubrik på ett språk, eller är för lång.`);
    if (r.steps.length < 2 || r.steps.length > 12) out.push(`crisis: rutinen ${r.key} ska ha mellan två och tolv steg.`);
    if (r.steps.some((s) => !both(s, 300))) out.push(`crisis: rutinen ${r.key} har ett steg som saknar text på ett språk, eller är för långt.`);
  }
  return out;
}
