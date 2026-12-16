/**
 * Engångslänken till den som åtgärdar (docs/avvikelser.md), t.ex. en hantverkare utan inloggning.
 * Bara en hash av nyckeln sparas. Länken gäller en tid, bara så länge ärendet är öppet, och tas bort
 * när den har använts.
 */
import { standingOf } from "@/core/company-status";
import type { Db } from "@/core/audit";
import { prisma } from "@/core/db";
import { unscoped } from "@/core/scope";
import { hashToken, newToken } from "@/core/tokens";
import { FIX_LINK_DAYS } from "./rules";

const OPEN = ["NEW", "ONGOING"] as const;

/** Ny länk (en tidigare slutar gälla). Ger nyckeln, som bara visas en gång, eller null om ärendet inte är öppet. */
export async function createFixLink(db: Db, id: string, now = new Date()): Promise<string | null> {
  const token = newToken();
  const n = await db.report.updateMany({ where: { id, status: { in: [...OPEN] } }, data: { fixTokenHash: hashToken(token), fixLinkUntil: new Date(now.getTime() + FIX_LINK_DAYS * 86_400_000) } });
  return n.count ? token : null;
}

export async function removeFixLink(db: Db, id: string): Promise<void> {
  await db.report.updateMany({ where: { id }, data: { fixTokenHash: null, fixLinkUntil: null } });
}

/** Ärendet bakom en länk, eller null om länken inte finns, har gått ut eller ärendet redan är åtgärdat. */
export async function reportByFixToken(token: string, now = new Date()) {
  if (!token || token.length > 100) return null;
  const report = await unscoped(() =>
    prisma.report.findUnique({ where: { fixTokenHash: hashToken(token) }, include: { unit: { include: { company: true } }, photos: { select: { id: true }, orderBy: { createdAt: "asc" } } } }),
  );
  if (!report || !report.fixLinkUntil || report.fixLinkUntil < now || !(OPEN as readonly string[]).includes(report.status)) return null;
  if (standingOf(report.unit.company, now) === "closed") return null;
  return report;
}

/**
 * Den som har länken skriver vad som gjordes. Ärendet går till kontroll och länken förbrukas, i samma
 * ändring. Ger false om länken hann användas eller tas bort.
 */
export async function useFixLink(db: Db, token: string, data: { name: string; fix: string; cause: string }, now = new Date()): Promise<boolean> {
  const n = await db.report.updateMany({
    where: { fixTokenHash: hashToken(token), fixLinkUntil: { gt: now }, status: { in: [...OPEN] } },
    data: { status: "VERIFY", fix: data.fix, ...(data.cause ? { cause: data.cause } : {}), fixedByName: data.name, fixedById: null, fixedAt: now, fixTokenHash: null, fixLinkUntil: null },
  });
  return n.count === 1;
}
