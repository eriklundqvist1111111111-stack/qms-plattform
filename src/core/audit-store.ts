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

/** Så många rader av loggen tas med i en revisionsmapp. */
export const AUDIT_EXPORT_MAX = 5000;

/**
 * Loggen för en period, äldst först, till revisionsmappen (docs/revision.md): enhetens rader och de som
 * gäller hela företaget. Högst AUDIT_EXPORT_MAX rader; `more` säger om det fanns fler.
 */
export async function auditBetween(who: { companyId: string; unitId: string }, range: { gte: Date; lt: Date }, words: AuditWords): Promise<{ rows: AuditRow[]; more: boolean }> {
  const rows = await prisma.auditLog.findMany({ where: { companyId: who.companyId, OR: [{ unitId: who.unitId }, { unitId: null }], at: range }, orderBy: { seq: "asc" }, take: AUDIT_EXPORT_MAX + 1 });
  return {
    rows: rows.slice(0, AUDIT_EXPORT_MAX).map((r) => ({ id: r.id, seq: r.seq, at: formatStamp(r.at), who: r.actorName, wholeCompany: r.unitId === null, ...describe(r, words) })),
    more: rows.length > AUDIT_EXPORT_MAX,
  };
}

export type Verification = { entries: number; brokenSeq: number | null; lastHash: string | null };

/** Kontrollerar hela kedjan av fingeravtryck för företaget (funktionen qms_audit_verify i databasen). */
export async function verifyAudit(companyId: string): Promise<Verification> {
  const [r] = await prisma.$queryRaw<{ entries: number; broken_seq: number | null; last_hash: string | null }[]>`SELECT * FROM qms_audit_verify(${companyId})`;
  return { entries: r?.entries ?? 0, brokenSeq: r?.broken_seq ?? null, lastHash: r?.last_hash ?? null };
}
