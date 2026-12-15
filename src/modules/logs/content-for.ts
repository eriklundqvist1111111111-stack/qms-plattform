/** Loggarnas innehåll för ett företag: paketets, om det har något, annars modulens eget. */
import { packOf } from "@/packs/registry";
import type { LogsContent } from "./content";
import { DEFAULT_CONTENT } from "./defaults";

export function logsContent(pack: string): LogsContent {
  return packOf(pack).content.logs ?? DEFAULT_CONTENT;
}
