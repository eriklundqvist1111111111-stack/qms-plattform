/** Leverantörsregistrets innehåll för ett företag: paketets, om det har något, annars modulens eget. */
import { packOf } from "@/packs/registry";
import type { SuppliersContent } from "./content";
import { DEFAULT_CONTENT } from "./defaults";

export function suppliersContent(pack: string): SuppliersContent {
  return packOf(pack).content.suppliers ?? DEFAULT_CONTENT;
}
