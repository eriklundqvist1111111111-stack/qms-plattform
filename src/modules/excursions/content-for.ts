/** Modulens innehåll för ett företag: paketets, om det har något, annars modulens eget. */
import { packOf } from "@/packs/registry";
import type { ExcursionsContent } from "./content";
import { DEFAULT_CONTENT } from "./defaults";

export function excursionsContent(pack: string): ExcursionsContent {
  return packOf(pack).content.excursions ?? DEFAULT_CONTENT;
}
