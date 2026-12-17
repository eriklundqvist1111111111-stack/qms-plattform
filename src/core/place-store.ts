/** Platserna i databasen. QR-sidorna har ingen inloggning: platsen hittas på koden, och enheten kommer från platsen. */
import { standingOf } from "./company-status";
import "server-only";
import { prisma } from "./db";
import { langOf, type Lang } from "./i18n";
import { PLACE_CODE } from "./places";
import { unscoped } from "./scope";
import { themeOf, type ThemeColors } from "./theme";

export type PublicPlace = { id: string; name: string; code: string; unitId: string; unitName: string; companyName: string; lang: Lang; theme: ThemeColors | null; company: { isDemo: boolean; modules: string[]; pack: string } };

/** Platsen bakom en QR-kod, eller null om koden inte finns eller platsen är avstängd. */
export async function placeByCode(code: string): Promise<PublicPlace | null> {
  if (!PLACE_CODE.test(code)) return null;
  const place = await unscoped(() => prisma.place.findUnique({ where: { code }, include: { unit: { include: { company: true } } } }));
  if (!place || !place.active) return null;
  const company = place.unit.company;
  // Ett avslutat företag (docs/kunder.md) har inga QR-sidor. Ett pausat har dem kvar.
  if (standingOf(company, new Date()) === "closed") return null;
  return {
    id: place.id, name: place.name, code: place.code, unitId: place.unitId, unitName: place.unit.name, companyName: company.name,
    lang: langOf(company.language), theme: themeOf(company.theme), company: { isDemo: company.isDemo, modules: company.modules, pack: company.pack },
  };
}
