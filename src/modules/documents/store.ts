/**
 * Dokumentregistret: läser dokumenten med sin gällande version och räknar ut läget. Allt går genom
 * spärren (src/core/db.ts), så bara den aktuella enhetens dokument syns.
 */
import "server-only";
import { toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import type { DocMessages } from "./messages";
import { docStatus, type DocStatus } from "./rules";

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
  reviewAt: string;
  obsoleteAt: string | null;
  status: DocStatus;
};

export type RegisterFilter = { q?: string; areaId?: string; typeId?: string; status?: string; obsolete?: boolean };

const ORDER = { late: 0, soon: 1, planned: 2, obsolete: 3 } as const;

/** Varningstiden för den aktuella enheten. */
export async function warnDaysFor(unitId: string): Promise<number> {
  return (await prisma.unit.findUnique({ where: { id: unitId }, select: { warnDays: true } }))?.warnDays ?? 30;
}

/** Raderna i registret: en per gällande version, och de ersatta versionerna om `obsolete` är valt. */
export async function registerRows(warnDays: number, m: DocMessages, filter: RegisterFilter = {}, today = todayIso()): Promise<DocRow[]> {
  const q = filter.q?.trim().slice(0, 100);
  const docs = await prisma.document.findMany({
    where: {
      ...(filter.areaId ? { areaId: filter.areaId } : {}),
      ...(filter.typeId ? { typeId: filter.typeId } : {}),
      ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { title: { contains: q, mode: "insensitive" } }, { location: { contains: q, mode: "insensitive" } }] } : {}),
    },
    include: {
      area: { select: { name: true } },
      type: { select: { name: true } },
      owner: { select: { name: true } },
      versions: { where: filter.obsolete ? {} : { obsoleteAt: null }, orderBy: [{ signedAt: "desc" }, { createdAt: "desc" }] },
    },
    orderBy: { code: "asc" },
  });
  const rows: DocRow[] = [];
  for (const d of docs) {
    for (const v of d.versions) {
      const reviewAt = toIso(v.reviewAt);
      rows.push({
        id: d.id, code: d.code, title: d.title, area: d.area.name, type: d.type.name, owner: d.owner?.name ?? null, location: d.location,
        version: v.version, signedAt: toIso(v.signedAt), reviewAt, obsoleteAt: v.obsoleteAt ? toIso(v.obsoleteAt) : null,
        status: docStatus(reviewAt, !!v.obsoleteAt, today, warnDays, m),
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
