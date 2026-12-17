/**
 * Dokumentregistret: läser dokumenten med sin gällande version och räknar ut läget. Allt går genom
 * spärren (src/core/db.ts), så bara den aktuella enhetens dokument syns.
 */
import "server-only";
import { toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import type { DocMessages } from "./messages";
import { CURRENT, docStatus, type DocStatus } from "./rules";

export type DocRow = {
  id: string;
  code: string;
  title: string;
  area: string;
  type: string;
  owner: string | null;
  location: string;
  version: string;
  signedAt: string;
  validMonths: number;
  reviewAt: string;
  obsoleteAt: string | null;
  status: DocStatus;
  /** Nivån Utökad: varför versionen gjordes, vad som ändrades, och vilka som skrev under. Tomt annars. */
  reason: string;
  changes: string;
  author: string;
  approver: string;
  /** Nivån Utökad: externt dokument med utgivare, och dagen dokumentet drogs in. */
  external: boolean;
  issuer: string;
  withdrawnAt: string | null;
};

export type RegisterFilter = { q?: string; areaId?: string; typeId?: string; status?: string; obsolete?: boolean };

const ORDER = { late: 0, soon: 1, planned: 2, obsolete: 3 } as const;

export { warnDaysFor } from "@/core/unit-store";

/** Raderna i registret: en per gällande version, och de ersatta versionerna om `obsolete` är valt. */
export async function registerRows(warnDays: number, m: DocMessages, filter: RegisterFilter = {}, today = todayIso()): Promise<DocRow[]> {
  const q = filter.q?.trim().slice(0, 100);
  const docs = await prisma.document.findMany({
    where: {
      // Indragna dokument visas bara tillsammans med de ersatta versionerna.
      ...(filter.obsolete ? {} : { withdrawnAt: null }),
      ...(filter.areaId ? { areaId: filter.areaId } : {}),
      ...(filter.typeId ? { typeId: filter.typeId } : {}),
      ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { title: { contains: q, mode: "insensitive" } }, { location: { contains: q, mode: "insensitive" } }] } : {}),
    },
    include: {
      area: { select: { name: true } },
      type: { select: { name: true } },
      owner: { select: { name: true } },
      versions: { where: filter.obsolete ? { stage: "approved" } : CURRENT, orderBy: [{ signedAt: "desc" }, { createdAt: "desc" }], include: { signatures: { select: { role: true, name: true } } } },
    },
    orderBy: { code: "asc" },
  });
  const rows: DocRow[] = [];
  for (const d of docs) {
    for (const v of d.versions) {
      const reviewAt = toIso(v.reviewAt);
      rows.push({
        id: d.id, code: d.code, title: d.title, area: d.area.name, type: d.type.name, owner: d.owner?.name ?? null, location: d.location,
        version: v.version, signedAt: toIso(v.signedAt), validMonths: v.validMonths, reviewAt, obsoleteAt: v.obsoleteAt ? toIso(v.obsoleteAt) : null,
        status: d.withdrawnAt && !v.obsoleteAt ? { kind: "obsolete", days: 0, tone: "neutral", label: m.statusWithdrawn } : docStatus(reviewAt, !!v.obsoleteAt, today, warnDays, m),
        external: d.external, issuer: d.issuer, withdrawnAt: d.withdrawnAt ? toIso(d.withdrawnAt) : null,
        reason: v.reason, changes: v.changes,
        author: v.signatures.find((s) => s.role === "author")?.name ?? "", approver: v.signatures.find((s) => s.role === "approver")?.name ?? "",
      });
    }
  }
  const wanted = filter.status;
  const shown = wanted === "late" || wanted === "soon" || wanted === "planned" ? rows.filter((r) => r.status.kind === wanted) : rows;
  // Det som brådskar först, sedan efter datum.
  return shown.sort((a, b) => ORDER[a.status.kind] - ORDER[b.status.kind] || a.reviewAt.localeCompare(b.reviewAt) || a.code.localeCompare(b.code));
}

/** Hur många gällande dokument som finns, är försenade och ska granskas snart. */
export function counts(rows: DocRow[]): { all: number; late: number; soon: number; planned: number } {
  const current = rows.filter((r) => r.status.kind !== "obsolete");
  const of = (kind: string) => current.filter((r) => r.status.kind === kind).length;
  return { all: current.length, late: of("late"), soon: of("soon"), planned: of("planned") };
}

/** Nivån Utökad: versioner som väntar (utkast, på granskning, eller godkända som väntar på sin dag), de som har väntat längst först. */
export async function pendingVersions() {
  return prisma.documentVersion.findMany({
    where: { stage: { in: ["draft", "review", "scheduled"] } },
    select: { id: true, version: true, stage: true, signedAt: true, createdById: true, createdBy: { select: { name: true } }, document: { select: { id: true, code: true, title: true } } },
    orderBy: { createdAt: "asc" },
  });
}
