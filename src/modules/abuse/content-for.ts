/** Modulens innehåll för ett företag: paketets, om det har något, annars modulens eget. */
import { packOf } from "@/packs/registry";
import type { AbuseContent } from "./content";
import { DEFAULT_CONTENT } from "./defaults";

export function abuseContent(pack: string): AbuseContent {
  return packOf(pack).content.abuse ?? DEFAULT_CONTENT;
}
