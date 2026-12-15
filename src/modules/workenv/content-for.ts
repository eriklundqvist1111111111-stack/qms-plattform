/** Modulens innehåll för företaget: paketets om det har något, annars modulens eget. */
import { packOf } from "@/packs/registry";
import type { WorkEnvContent } from "./content";
import { DEFAULT_CONTENT } from "./defaults";

export function workEnvContent(pack: string): WorkEnvContent {
  return packOf(pack).content.workenv ?? DEFAULT_CONTENT;
}
