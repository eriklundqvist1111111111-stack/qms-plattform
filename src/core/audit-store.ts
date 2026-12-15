/** Läser ändringsloggen. Bara läsning: loggen skrivs av databasen själv och kan inte ändras. */
import "server-only";
import { describe, type AuditText, type AuditWords } from "./audit-text";
import { prisma } from "./db";
import { formatStamp } from "./format";

export const PAGE_SIZE = 50;

export type AuditRow = AuditText & { id: string; seq: number; at: string; who: string; wholeCompany: boolean };

/**
 * En sida av loggen, senaste först: enhetens rader och de som gäller hela företaget. Loggen hör till
 * företaget och går inte genom spärren, så företaget och enheten anges alltid här.
 */
export async function auditPage(who: { companyId: string; unitId: string }, page: number, words: AuditWords): Promise<{ rows: AuditRow[]; total: number }> {
  const where = { companyId: who.companyId, OR: [{ unitId: who.unitId }, { unitId: null }] };
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { seq: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    prisma.auditLog.count({ where }),
  ]);
  return {
    rows: rows.map((r) => ({ id: r.id, seq: r.seq, at: formatStamp(r.at), who: r.actorName, wholeCompany: r.unitId === null, ...describe(r, words) })),
    total,
  };
}

/** Så många rader av loggen ryms i en fil i revisionsmappen. Är loggen längre delas den i flera filer. */
export const AUDIT_EXPORT_ROWS = 5000;
/** Högst så här många filer med logg i en mapp (100 000 rader): en spärr, så att mappen alltid går att göra på en gång. */
export const AUDIT_EXPORT_FILES = 20;

/**
 * Loggen för en period, äldst först, till revisionsmappen (docs/revision.md): enhetens rader och de som
 * gäller hela företaget. Hämtas en bit i taget (`size` rader), så att en lång logg inte läses in på en gång.
 */
export async function* auditPages(who: { companyId: string; unitId: string }, range: { gte: Date; lt: Date }, words: AuditWords, size = AUDIT_EXPORT_ROWS): AsyncGenerator<AuditRow[]> {
  let after: number | null = null;
  for (;;) {
    const rows: Awaited<ReturnType<typeof prisma.auditLog.findMany>> = await prisma.auditLog.findMany({
      where: { companyId: who.companyId, OR: [{ unitId: who.unitId }, { unitId: null }], at: range, ...(after === null ? {} : { seq: { gt: after } }) },
      orderBy: { seq: "asc" },
      take: size,
    });
    if (rows.length === 0) return;
    yield rows.map((r) => ({ id: r.id, seq: r.seq, at: formatStamp(r.at), who: r.actorName, wholeCompany: r.unitId === null, ...describe(r, words) }));
    if (rows.length < size) return;
    after = rows[rows.length - 1]!.seq;
  }
}

export type Verification = { entries: number; brokenSeq: number | null; lastHash: string | null };

/** Kontrollerar hela kedjan av fingeravtryck för företaget (funktionen qms_audit_verify i databasen). */
export async function verifyAudit(companyId: string): Promise<Verification> {
  const [r] = await prisma.$queryRaw<{ entries: number; broken_seq: number | null; last_hash: string | null }[]>`SELECT * FROM qms_audit_verify(${companyId})`;
  return { entries: r?.entries ?? 0, brokenSeq: r?.broken_seq ?? null, lastHash: r?.last_hash ?? null };
}
