/** Leveransernas innehåll för ett företag: paketets, om det har något, annars modulens eget. */
import { packOf } from "@/packs/registry";
import type { DeliveriesContent } from "./content";
import { DEFAULT_CONTENT } from "./defaults";

export function deliveriesContent(pack: string): DeliveriesContent {
  return packOf(pack).content.deliveries ?? DEFAULT_CONTENT;
}
