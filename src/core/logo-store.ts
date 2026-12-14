/** Logotypen i databasen. Bilden loggas inte, men att den byttes syns i ändringsloggen (Company.logoAt). */
import type { Db } from "./audit";
import { prisma } from "./db";
import type { LogoType } from "./logo";

export async function saveLogo(db: Db, companyId: string, type: LogoType, data: Uint8Array, now = new Date()): Promise<void> {
  const bytes = Buffer.from(data);
  await db.companyLogo.upsert({ where: { companyId }, create: { companyId, type, data: bytes }, update: { type, data: bytes } });
  await db.company.update({ where: { id: companyId }, data: { logoAt: now } });
}

export async function removeLogo(db: Db, companyId: string): Promise<void> {
  await db.companyLogo.deleteMany({ where: { companyId } });
  await db.company.update({ where: { id: companyId }, data: { logoAt: null } });
}

export async function readLogo(companyId: string): Promise<{ type: string; data: Uint8Array } | null> {
  return prisma.companyLogo.findUnique({ where: { companyId }, select: { type: true, data: true } });
}
