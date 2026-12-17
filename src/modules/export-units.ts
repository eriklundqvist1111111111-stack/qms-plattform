/** Vilka enheter en export av allt gäller (docs/kunder.md), och raden i ändringsloggen om vem som hämtade. */
import "server-only";
import { audited, type Actor } from "@/core/audit";
import { prisma } from "@/core/db";
import { unscoped, withUnit } from "@/core/scope";
import type { ExportUnit } from "./export-all";

/** Enheterna där personen är ansvarig: det är dem hen får hämta ut. */
export async function adminUnits(accountId: string, companyId: string): Promise<ExportUnit[]> {
  const users = await unscoped(() => prisma.user.findMany({ where: { accountId, role: "ADMIN", active: true, readLink: null, unit: { companyId } }, select: { unit: { select: { id: true, name: true, createdAt: true } } } }));
  return users.map((u) => u.unit).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()).map(({ id, name }) => ({ id, name }));
}

/** Alla företagets enheter, när ägaren hämtar. */
export async function allUnits(companyId: string): Promise<ExportUnit[]> {
  return unscoped(() => prisma.unit.findMany({ where: { companyId }, select: { id: true, name: true }, orderBy: { createdAt: "asc" } }));
}

/** Skriver i varje enhets ändringslogg att uppgifterna hämtades ut, och av vem. */
export async function markExported(actor: Actor, units: ExportUnit[], now = new Date()): Promise<void> {
  for (const unit of units) await withUnit(unit.id, () => audited(actor, (db) => db.unit.update({ where: { id: unit.id }, data: { lastExportAt: now } })));
}
