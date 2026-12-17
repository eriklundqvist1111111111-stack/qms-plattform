/** Ändringshanteringens innehåll för ett företag: paketets, om det har något, annars modulens eget. */
import { packOf } from "@/packs/registry";
import type { ChangesContent } from "./content";
import { DEFAULT_CONTENT } from "./defaults";

export function changesContent(pack: string): ChangesContent {
  return packOf(pack).content.changes ?? DEFAULT_CONTENT;
}
