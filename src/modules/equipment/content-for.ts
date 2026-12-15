/** Utrustningsregistrets innehåll för ett företag: paketets, om det har något, annars modulens eget. */
import { packOf } from "@/packs/registry";
import type { EquipmentContent } from "./content";
import { DEFAULT_CONTENT } from "./defaults";

export function equipmentContent(pack: string): EquipmentContent {
  return packOf(pack).content.equipment ?? DEFAULT_CONTENT;
}
