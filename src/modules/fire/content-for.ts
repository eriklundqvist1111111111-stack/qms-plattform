/** Modulens innehåll för företaget: paketets om det har något, annars modulens eget. */
import { packOf } from "@/packs/registry";
import type { FireContent } from "./content";
import { DEFAULT_CONTENT } from "./defaults";

export function fireContent(pack: string): FireContent {
  return packOf(pack).content.fire ?? DEFAULT_CONTENT;
}
