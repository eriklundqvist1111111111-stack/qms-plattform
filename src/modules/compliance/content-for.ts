/** Kravlistorna för ett företag: modulens egna, och paketets om det har några (branschens listor). */
import { packOf } from "@/packs/registry";
import type { AgendaPoint, ComplianceContent, RequirementList } from "./content";
import { DEFAULT_CONTENT } from "./defaults";

/** Modulens egna listor först, sedan paketets. En lista i paketet med samma nyckel ersätter modulens. */
export function complianceContent(pack: string): ComplianceContent {
  const extra = packOf(pack).content.compliance?.lists ?? [];
  const replaced = new Set(extra.map((l) => l.key));
  return { lists: [...DEFAULT_CONTENT.lists.filter((l) => !replaced.has(l.key)), ...extra] };
}

export function findList(pack: string, key: string): RequirementList | null {
  return complianceContent(pack).lists.find((l) => l.key === key) ?? null;
}

/** Dagordningen i ledningens genomgång: paketets om det har någon, annars modulens egen. */
export function reviewAgenda(pack: string): AgendaPoint[] {
  return packOf(pack).content.compliance?.review ?? DEFAULT_CONTENT.review;
}
