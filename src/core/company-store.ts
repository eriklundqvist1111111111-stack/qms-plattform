/**
 * Företagen, för ägarsidan (docs/demo.md). Företag är en gemensam tabell: bara ägarsidan läser alla.
 * Demoföretagen visas inte.
 */
import { prisma } from "./db";
import { unscoped } from "./scope";

export async function listCompanies() {
  return unscoped(() =>
    prisma.company.findMany({
      where: { isDemo: false },
      select: { id: true, name: true, pack: true, createdAt: true, _count: { select: { accounts: true } } },
      orderBy: { createdAt: "desc" },
    }),
  );
}
