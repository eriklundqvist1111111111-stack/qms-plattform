/**
 * Alla branschpaket, i den ordning de visas när ett nytt företag läggs upp (docs/moduler.md). Det första
 * är förvalet. Grunden (src/core) importerar aldrig härifrån: sidorna skickar paketet till grundens regler.
 * En modul läser bara sin egen del: `packOf(user.pack).content.<modulens nyckel>`.
 */
import { findPack } from "@/core/packs";
import { documentsOnly } from "./documents/pack";
import { general } from "./general/pack";
import { kitchen } from "./kitchen/pack";
import { preschool } from "./preschool/pack";
import type { AppPack } from "./types";

export const PACKS: AppPack[] = [general, kitchen, preschool, documentsOnly];

/** Företagets paket (Company.pack). */
export function packOf(key: string | null | undefined): AppPack {
  return findPack(PACKS, key);
}
