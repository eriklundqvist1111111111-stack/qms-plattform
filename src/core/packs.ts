/**
 * Branschpaket (docs/moduler.md). Ett paket är bara innehåll: vilka moduler ett nytt företag börjar med,
 * guidens frågor och det modulerna fylls med. Paketen ligger i `src/packs`, och listan finns i
 * `src/packs/registry.ts`. Här finns bara formen och reglerna: grunden känner inte till något enskilt paket.
 */
import { guideProblems, type GuideArea } from "./guide";
import type { ModuleDef, Text } from "./modules";

/**
 * Paketets regler om personuppgifter (docs/moduler.md). `note` står vid fritextfält där något rapporteras,
 * t.ex. "Skriv inga namn på barn". Med `names` varnar appen dessutom när något i texten ser ut som ett
 * förnamn (src/core/name-guard.ts): `word` är ordet som skrivs i stället ("barn" ger "barn A"), och `ask`
 * det som står efter varningen.
 */
export type PackPrivacy = { note: Text; names?: { word: Text; ask: Text } };

export type Pack<C = Record<string, unknown>> = {
  /** Fast nyckel, sparas i Company.pack. Byts aldrig. */
  key: string;
  name: Text;
  /** En rad om vem paketet är till för. */
  short: Text;
  /** Modulerna som är på från början. Den ansvariga kan slå på och av fler efteråt. */
  modules: string[];
  guide: GuideArea[];
  /** Vad som gäller för personuppgifter i branschen. Utan det står inget särskilt vid fälten. */
  privacy?: PackPrivacy;
  /** Det modulerna fylls med, per modulens nyckel. Varje modul bestämmer formen på sin del. */
  content: C;
};

/** Företagets paket. Ett okänt paket (t.ex. ett som har tagits bort) ger det första i listan. */
export function findPack<P extends Pack<unknown>>(packs: P[], key: string | null | undefined): P {
  return packs.find((p) => p.key === key) ?? packs[0]!;
}

/** Fel i paketen (tom lista = i ordning). Körs av ett test. */
export function packProblems(packs: Pack<unknown>[], modules: ModuleDef[], coreFacts: readonly string[]): string[] {
  const out: string[] = [];
  const moduleKeys = new Set(modules.map((m) => m.key));
  const facts = new Set([...coreFacts, ...modules.flatMap((m) => m.facts ?? [])]);
  const seen = new Set<string>();
  for (const p of packs) {
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(p.key)) out.push(`${p.key}: nyckeln ska vara små bokstäver, siffror och bindestreck.`);
    if (seen.has(p.key)) out.push(`${p.key}: nyckeln finns två gånger.`);
    seen.add(p.key);
    for (const t of [p.name, p.short, ...(p.privacy ? [p.privacy.note, ...(p.privacy.names ? [p.privacy.names.word, p.privacy.names.ask] : [])] : [])]) if (!t.sv.trim() || !t.en.trim()) out.push(`${p.key}: en text saknas på svenska eller engelska.`);
    for (const k of p.modules) if (!moduleKeys.has(k)) out.push(`${p.key}: modulen finns inte (${k}).`);
    // Samma ordning som i registret: det är så listan sparas när den ansvariga slår på och av moduler.
    const order = p.modules.map((k) => modules.findIndex((m) => m.key === k));
    if (order.some((v, i) => i > 0 && v < order[i - 1]!)) out.push(`${p.key}: modulerna ska stå i samma ordning som i registret.`);
    for (const k of Object.keys((p.content ?? {}) as object)) if (!moduleKeys.has(k)) out.push(`${p.key}: innehåll för en modul som inte finns (${k}).`);
    out.push(...guideProblems(p.guide, moduleKeys, facts).map((e) => `${p.key}: ${e}`));
  }
  return out;
}
