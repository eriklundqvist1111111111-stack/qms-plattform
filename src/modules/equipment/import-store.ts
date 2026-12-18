/**
 * Inläsningen av historik mot databasen (docs/utrustning.md): vilken utrustning som redan finns, vad som görs
 * regelbundet med den, och vilka tillfällen som redan är inlagda. Allt går genom spärren, så bara den aktuella
 * enhetens register syns.
 */
import "server-only";
import type { Db } from "@/core/audit";
import { fromIso, toIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { checkKey, equipmentKey, recordKey, type ImportRow } from "./import";
import { label, nextFor } from "./rules";

export type ImportPlan = {
  /** Tillfällena som läses in. */
  rows: ImportRow[];
  /** Tillfällen som redan finns (samma utrustning, samma sak, samma dag) och hoppas över. */
  skipped: number;
  /** Utrustning som läggs upp, med märkningen. */
  newEquipment: string[];
  /** Det som görs regelbundet och läggs upp, t.ex. "Våg (BA 061): Kalibrering". */
  newChecks: string[];
};

type Client = Pick<Db, "equipment" | "equipmentCheck" | "equipmentRecord">;

async function context(db: Client) {
  const equipment = await db.equipment.findMany({ select: { id: true, name: true, tag: true, checks: { select: { id: true, name: true, months: true, every: true, records: { select: { doneAt: true } } } } } });
  const items = new Map<string, { id: string; name: string; tag: string }>();
  const checks = new Map<string, { id: string }>();
  const records = new Set<string>();
  for (const e of equipment) {
    const row = { equipment: e.name, tag: e.tag };
    items.set(equipmentKey(row), e);
    for (const c of e.checks) {
      checks.set(checkKey({ ...row, check: c.name }), c);
      for (const r of c.records) records.add(recordKey({ ...row, check: c.name, doneAt: toIso(r.doneAt) }));
    }
  }
  return { items, checks, records };
}

/** Den första raden för varje nyckel, i filens ordning. */
function firstBy<T>(rows: T[], key: (r: T) => string): Map<string, T> {
  const out = new Map<string, T>();
  for (const r of rows) if (!out.has(key(r))) out.set(key(r), r);
  return out;
}

/** Det senaste tillfället i filen för varje sak som görs regelbundet: dess intervall är det som gäller nu. */
function latestBy(rows: ImportRow[]): Map<string, ImportRow> {
  const out = new Map<string, ImportRow>();
  for (const r of rows) {
    const have = out.get(checkKey(r));
    if (!have || r.doneAt > have.doneAt) out.set(checkKey(r), r);
  }
  return out;
}

/** Vad som händer om raderna läses in nu. Ändrar inget. */
export async function planImport(rows: ImportRow[], db: Client = prisma): Promise<ImportPlan> {
  const c = await context(db);
  const fresh = rows.filter((r) => !c.records.has(recordKey(r)));
  const newEquipment = [...firstBy(fresh, equipmentKey).entries()].filter(([k]) => !c.items.has(k)).map(([, r]) => label({ name: r.equipment, tag: r.tag }));
  const newChecks = [...firstBy(fresh, checkKey).entries()].filter(([k]) => !c.checks.has(k)).map(([, r]) => `${label({ name: r.equipment, tag: r.tag })}: ${r.check}`);
  return { rows: fresh, skipped: rows.length - fresh.length, newEquipment, newChecks };
}

/**
 * Läser in raderna i en och samma ändring: utrustningen först, sedan det som görs regelbundet, sedan
 * tillfällena. Det som läggs upp av inläsningen spärrar inte: det väljer den ansvariga efteråt.
 */
export async function saveImport(db: Db, rows: ImportRow[], by: { id: string; name: string }): Promise<{ imported: number; skipped: number; equipment: number }> {
  const plan = await planImport(rows, db);
  const c = await context(db);
  let added = 0;
  for (const [k, r] of firstBy(plan.rows, equipmentKey)) {
    if (c.items.has(k)) continue;
    const made = await db.equipment.create({ data: { name: r.equipment, tag: r.tag, maker: r.maker, model: r.model, serial: r.serial }, select: { id: true, name: true, tag: true } });
    c.items.set(k, made);
    added++;
  }
  for (const [k, r] of latestBy(plan.rows)) {
    if (c.checks.has(k)) continue;
    const e = c.items.get(equipmentKey(r))!;
    c.checks.set(k, await db.equipmentCheck.create({ data: { equipmentId: e.id, equipmentName: label(e), name: r.check, months: r.count, every: r.every }, select: { id: true } }));
  }
  // Många rader: ett anrop (bygget och driften körs mot en databas långt bort).
  if (plan.rows.length) {
    await db.equipmentRecord.createMany({
      data: plan.rows.map((r) => {
        const e = c.items.get(equipmentKey(r))!;
        const nextAt = nextFor(r.doneAt, r.count, r.result, r.nextAt, r.every);
        return {
          checkId: c.checks.get(checkKey(r))!.id, equipmentName: label(e), checkName: r.check, doneAt: fromIso(r.doneAt), result: r.result, note: r.note, location: r.location,
          nextAt: nextAt ? fromIso(nextAt) : null,
          // Står det i filen vem som gjorde det sparas det namnet. Annars den som läser in.
          doneById: r.by ? null : by.id, doneByName: r.by || by.name,
        };
      }),
    });
  }
  return { imported: plan.rows.length, skipped: plan.skipped, equipment: added };
}
