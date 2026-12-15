/**
 * Paketets regler om personuppgifter på ett språk, som en sida skickar till ett formulär (docs/moduler.md).
 * Null när paketet inte har några: då står inget särskilt vid fälten.
 */
import { MESSAGES, type Lang } from "@/core/i18n";
import { packOf } from "./registry";

export type PrivacyWords = {
  /** Raden vid fältet. */
  note: string;
  /** Spärren mot namn, om paketet har den: ordet som skrivs i stället, och varningens texter. */
  names: { word: string; ask: string; found: string; replace: string; again: string } | null;
};

export function privacyFor(pack: string, lang: Lang): PrivacyWords | null {
  const p = packOf(pack).privacy;
  if (!p) return null;
  const w = MESSAGES[lang].nameGuard;
  return { note: p.note[lang], names: p.names ? { word: p.names.word[lang], ask: p.names.ask[lang], found: w.found, replace: w.replace, again: w.again } : null };
}
