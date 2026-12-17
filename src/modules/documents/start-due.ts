/**
 * Nivån Utökad (docs/dokument.md): en godkänd version som gäller från ett senare datum börjar gälla när dagen
 * kommer. Det görs av morgonens körning, och när någon öppnar dokumenten ifall körningen inte har gått.
 * Körs inom enheten. Ändringen står i loggen som gjord av systemet.
 */
import "server-only";
import { audited, SYSTEM } from "@/core/audit";
import { fromIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { activateDue } from "./approval";

export async function startDue(now = new Date()): Promise<number> {
  // Oftast finns inget att göra: då skrivs inget.
  const waiting = await prisma.documentVersion.count({ where: { stage: "scheduled", signedAt: { lte: fromIso(todayIso(now)) } } });
  return waiting ? audited(SYSTEM, (db) => activateDue(db, now)) : 0;
}
