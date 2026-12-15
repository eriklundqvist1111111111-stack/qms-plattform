/** Krisplanens innehåll för ett företag: paketets, om det har något, annars modulens eget. */
import { packOf } from "@/packs/registry";
import type { CrisisContent } from "./content";
import { DEFAULT_CONTENT } from "./defaults";

export function crisisContent(pack: string): CrisisContent {
  return packOf(pack).content.crisis ?? DEFAULT_CONTENT;
}
