/**
 * Företagen, för ägarsidan (docs/demo.md). Företag är en gemensam tabell: bara ägarsidan läser alla.
 * Demoföretagen visas inte.
 */
import { audited, type Actor } from "./audit";
import type { Status } from "./company-status";
import { prisma } from "./db";
import { unscoped, withUnit } from "./scope";

export async function listCompanies() {
  return unscoped(() =>
    prisma.company.findMany({
      where: { isDemo: false },
      select: { id: true, name: true, pack: true, createdAt: true, status: true, activeUntil: true, isDemo: true, ownerNote: { select: { note: true } }, _count: { select: { accounts: true } } },
      orderBy: { createdAt: "desc" },
    }),
  );
}

/**
 * Ägaren byter kundens läge (docs/kunder.md). Läget och datumet loggas i kundens ändringslogg, i ägarens namn.
 * Anteckningen är ägarens egen och loggas inte. Ett avslutat företag loggas ut överallt. Svarar false om
 * företaget inte finns, eller är ett demoföretag.
 */
export async function setCompanyStatus(actor: Actor, companyId: string, input: { status: Status; activeUntil: Date | null; note: string }): Promise<boolean> {
  const company = await unscoped(() => prisma.company.findFirst({ where: { id: companyId, isDemo: false }, select: { id: true, units: { select: { id: true }, orderBy: { createdAt: "asc" }, take: 1 } } }));
  const unitId = company?.units[0]?.id;
  if (!company || !unitId) return false;
  // Datumet hör till prov (sista dagen) och aktiv (pausas efter). I de andra lägena betyder det ingenting.
  const activeUntil = input.status === "TRIAL" || input.status === "ACTIVE" ? input.activeUntil : null;
  await withUnit(unitId, () => audited(actor, (db) => db.company.update({ where: { id: company.id }, data: { status: input.status, activeUntil } })));
  const note = input.note.trim().slice(0, 500);
  if (note) await prisma.ownerNote.upsert({ where: { companyId }, create: { companyId, note }, update: { note } });
  else await prisma.ownerNote.deleteMany({ where: { companyId } });
  if (input.status === "CLOSED") await unscoped(() => prisma.session.deleteMany({ where: { user: { unit: { companyId } } } }));
  return true;
}
