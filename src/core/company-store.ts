/**
 * Företagen, för ägarsidan (docs/demo.md). Företag är en gemensam tabell: bara ägarsidan läser alla.
 * Demoföretagen visas inte.
 */
import { Prisma } from "@prisma/client";
import { levelsOf } from "./levels";
import { prunedLevels, prunedModules, type Plan } from "./plan";
import { audited, type Actor } from "./audit";
import type { Status } from "./company-status";
import { prisma } from "./db";
import { removeFile } from "./files";
import { keysOfCompany } from "./stored-files";
import { unscoped, withUnit } from "./scope";

export async function listCompanies() {
  return unscoped(() =>
    prisma.company.findMany({
      where: { isDemo: false },
      select: { id: true, name: true, pack: true, createdAt: true, status: true, activeUntil: true, isDemo: true, ownerNote: { select: { note: true } }, accounts: { select: { email: true } }, _count: { select: { accounts: true } } },
      orderBy: { createdAt: "desc" },
    }),
  );
}

/** En kund med sina enheter och användare, till kundens sida på ägarsidan. Inte demoföretag. */
export async function companyForOwner(id: string) {
  return unscoped(() =>
    prisma.company.findFirst({
      where: { id, isDemo: false },
      select: {
        id: true, name: true, pack: true, language: true, createdAt: true, status: true, activeUntil: true, isDemo: true, modules: true, requireTwoStep: true, fileUpload: true, included: true,
        moduleRequests: { orderBy: { createdAt: "asc" } },
        ownerNote: { select: { note: true } },
        units: { orderBy: { createdAt: "asc" }, select: { id: true, name: true, users: { where: { readLink: null }, orderBy: [{ active: "desc" }, { name: "asc" }], select: { id: true, name: true, role: true, active: true, account: { select: { email: true, passwordHash: true, twoStepAt: true } } } } } },
      },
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

/**
 * Ägaren bestämmer vad som ingår i kundens avtal (src/core/plan.ts, docs/kunder.md). Null = allt ingår. Det som
 * är påslaget men inte längre ingår stängs av i samma ändring, och nivån Utökad går tillbaka till Enkel där den
 * inte ingår: det som är sparat ligger kvar. Frågor om moduler som nu ingår tas bort. Loggas i kundens
 * ändringslogg, i ägarens namn. Svarar false om företaget inte finns, eller är ett demoföretag.
 */
export async function setCompanyPlan(actor: Actor, companyId: string, plan: Plan | null): Promise<boolean> {
  const company = await unscoped(() => prisma.company.findFirst({ where: { id: companyId, isDemo: false }, select: { id: true, modules: true, levels: true, units: { select: { id: true }, orderBy: { createdAt: "asc" }, take: 1 } } }));
  const unitId = company?.units[0]?.id;
  if (!company || !unitId) return false;
  const levels = prunedLevels(levelsOf(company.levels), plan);
  await withUnit(unitId, () =>
    audited(actor, (db) => db.company.update({ where: { id: company.id }, data: { included: plan ?? Prisma.DbNull, modules: prunedModules(company.modules, plan), levels: levels ?? Prisma.DbNull } })),
  );
  await prisma.moduleRequest.deleteMany({
    where: plan ? { companyId, OR: [{ extended: false, moduleKey: { in: plan.modules } }, { extended: true, moduleKey: { in: plan.extended } }] } : { companyId },
  });
  return true;
}

/**
 * Tar bort ett företag med alla uppgifter (docs/kunder.md): enheter, personer, allt i modulerna, bilder,
 * uppladdade filer och ändringsloggen. Det går inte att ångra. Bara för ett avslutat företag som inte är en
 * demo, och bara när namnet har skrivits av. Kvar blir en rad om att företaget fanns och togs bort.
 *
 * Ändringsloggen är annars låst i databasen. Undantaget gäller transaktionen där `qms.erase_company` är satt
 * till företagets id (prisma/migrations/20261231150000_ta_bort_foretag).
 */
export async function eraseCompany(companyId: string, typedName: string): Promise<"ok" | "gone" | "not-closed" | "name"> {
  const company = await unscoped(() =>
    prisma.company.findFirst({
      where: { id: companyId, isDemo: false },
      select: { id: true, name: true, status: true, createdAt: true, _count: { select: { units: true, accounts: true } } },
    }),
  );
  if (!company) return "gone";
  if (company.status !== "CLOSED") return "not-closed";
  if (typedName.trim() !== company.name) return "name";
  // Filerna ligger i fillagringen, inte i databasen: platserna hämtas innan raderna försvinner.
  // Registret (docs/fillagring.md) har alla filer som ligger kvar i lagret, också de som är raderade i appen.
  // Det här är det enda stället där appen tar bort sparade filer ur lagret: kunden har rätt att bli raderad.
  const files = await keysOfCompany(companyId);
  await unscoped(() =>
    prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('qms.erase_company', ${company.id}, true) AS a`;
      // Läget kontrolleras en gång till i samma ändring, så att ett företag som just slogs på inte försvinner.
      const n = await tx.company.deleteMany({ where: { id: company.id, isDemo: false, status: "CLOSED" } });
      if (n.count !== 1) throw new Error("Företaget är inte avslutat.");
      await tx.erasedCompany.create({ data: { name: company.name, createdAt: company.createdAt, units: company._count.units, people: company._count.accounts } });
    }, { timeout: 60_000, maxWait: 10_000 }),
  );
  for (const key of files) await removeFile(key);
  return "ok";
}

/** Företag som har tagits bort, de senaste först. */
export async function erasedCompanies(take = 20) {
  return prisma.erasedCompany.findMany({ orderBy: { erasedAt: "desc" }, take });
}
