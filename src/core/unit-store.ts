/** Enhetens egna inställningar som flera delar läser. */
import "server-only";
import { prisma } from "./db";
import { SOON_DAYS } from "./overview";

/** Varningstiden: hur många dagar i förväg något visas som Snart. Gäller åtgärder och alla moduler med datum. */
export async function warnDaysFor(unitId: string): Promise<number> {
  return (await prisma.unit.findUnique({ where: { id: unitId }, select: { warnDays: true } }))?.warnDays ?? SOON_DAYS;
}
