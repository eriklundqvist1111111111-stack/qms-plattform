/** Rapporternas innehåll för ett företag: paketets sorter, om det har några. */
import { PACKS, packOf } from "@/packs/registry";
import type { ReportSort } from "./content";

export function reportSorts(pack: string): ReportSort[] {
  return packOf(pack).content.reports?.sorts ?? [];
}

/**
 * Sorten för en nyckel, i vilket paket som helst: ändringsloggen och revisionsmappen vet inte alltid vilket
 * paket företaget har, och ett ärende behåller sin sort även om paketet byts. Nycklarna är unika bland paketen.
 */
export function sortByKey(key: string): ReportSort | undefined {
  for (const p of PACKS) {
    const sort = p.content.reports?.sorts.find((s) => s.key === key);
    if (sort) return sort;
  }
  return undefined;
}
