/**
 * Inläsningen mot databasen (docs/excel.md): vad som redan finns, vilka områden och typer som behöver
 * läggas till, och vem som är ägare. Allt går genom spärren, så bara den aktuella enhetens register syns.
 */
import { withTrash } from "@/core/trash";
import "server-only";
import type { Db } from "@/core/audit";
import { addMonths, fromIso } from "@/core/dates";
import { prisma } from "@/core/db";
import type { ImportRow } from "./import";

export type ImportPlan = {
  /** Raderna som läses in. */
  rows: ImportRow[];
  /** ID-nummer som redan finns i registret och hoppas över. */
  skipped: string[];
  newAreas: string[];
  newTypes: string[];
  /** ID-nummer där ägaren i filen inte finns bland användarna. */
  noOwner: string[];
};

const key = (s: string) => s.trim().toLowerCase();

/** Namnen i filen som inte finns än, med den första stavningen. */
function missing(names: string[], existing: { name: string }[]): string[] {
  const have = new Set(existing.map((e) => key(e.name)));
  const out = new Map<string, string>();
  for (const n of names) if (!have.has(key(n)) && !out.has(key(n))) out.set(key(n), n);
  return [...out.values()];
}

type Client = Pick<Db, "document" | "documentArea" | "documentType" | "user">;

async function context(db: Client) {
  const [codes, areas, types, people] = await Promise.all([
    // Också dokumenten i papperskorgen har sitt ID-nummer kvar (docs/papperskorg.md).
    withTrash(() => db.document.findMany({ select: { code: true } })),
    db.documentArea.findMany({ select: { id: true, name: true } }),
    db.documentType.findMany({ select: { id: true, name: true } }),
    db.user.findMany({ where: { active: true }, select: { id: true, name: true, account: { select: { email: true } } } }),
  ]);
  const owners = new Map<string, string>();
  for (const p of people) {
    owners.set(key(p.name), p.id);
    owners.set(key(p.account.email), p.id);
  }
  return { codes: new Set(codes.map((c) => c.code)), areas, types, owners };
}

/** Vad som händer om raderna läses in nu. Ändrar inget. */
export async function planImport(rows: ImportRow[], db: Client = prisma): Promise<ImportPlan> {
  const c = await context(db);
  const fresh = rows.filter((r) => !c.codes.has(r.code));
  return {
    rows: fresh,
    skipped: rows.filter((r) => c.codes.has(r.code)).map((r) => r.code),
    newAreas: missing(fresh.map((r) => r.area), c.areas),
    newTypes: missing(fresh.map((r) => r.type), c.types),
    noOwner: fresh.filter((r) => r.owner && !c.owners.has(key(r.owner))).map((r) => r.code),
  };
}

/** Läser in raderna i en och samma ändring: nya områden och typer först, sedan dokumenten med sin version. */
export async function saveImport(db: Db, rows: ImportRow[], userId: string): Promise<{ imported: number; skipped: number }> {
  const plan = await planImport(rows, db);
  for (const name of plan.newAreas) await db.documentArea.create({ data: { name } });
  for (const name of plan.newTypes) await db.documentType.create({ data: { name } });
  const c = await context(db);
  const areaId = new Map(c.areas.map((a) => [key(a.name), a.id]));
  const typeId = new Map(c.types.map((t) => [key(t.name), t.id]));
  for (const r of plan.rows) {
    const doc = await db.document.create({
      data: { code: r.code, title: r.title, areaId: areaId.get(key(r.area))!, typeId: typeId.get(key(r.type))!, ownerId: (r.owner && c.owners.get(key(r.owner))) || null, location: r.location },
    });
    await db.documentVersion.create({
      data: { documentId: doc.id, version: r.version, validMonths: r.validMonths, signedAt: fromIso(r.signedAt), reviewAt: fromIso(addMonths(r.signedAt, r.validMonths)), createdById: userId },
    });
  }
  return { imported: plan.rows.length, skipped: plan.skipped.length };
}
