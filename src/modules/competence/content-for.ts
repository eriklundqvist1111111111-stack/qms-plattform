/** Modulens innehåll för företaget: paketets om det har något, annars modulens eget. */
import { packOf } from "@/packs/registry";
import type { CompetenceContent } from "./content";
import { DEFAULT_CONTENT } from "./defaults";

export function competenceContent(pack: string): CompetenceContent {
  return packOf(pack).content.competence ?? DEFAULT_CONTENT;
}
