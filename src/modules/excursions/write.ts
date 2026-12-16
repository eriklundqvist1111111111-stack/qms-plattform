/**
 * Sparar i modulen: utflyktsmålen, de egna punkterna i kontrollen, avfärden och hemkomsten. Körs i en
 * ändring (`asUser`, eller `audited` från QR-sidan) för enheten. Ligger för sig, utan något som bara går
 * att köra i appen.
 */
import type { Db } from "@/core/audit";
import { countProblem, type SiteInput } from "./rules";

/** Sparar ett utflyktsmål: ett nytt, eller ett som finns. Samma uppgifter sparas inte om. */
export async function saveSite(db: Db, id: string | null, input: SiteInput): Promise<{ id: string } | "gone"> {
  if (!id) return db.excursionSite.create({ data: input, select: { id: true } });
  const row = await db.excursionSite.findFirst({ where: { id } });
  if (!row) return "gone";
  if (row.name !== input.name || row.measures !== input.measures || row.hazards.join() !== input.hazards.join()) await db.excursionSite.update({ where: { id }, data: input });
  return { id };
}

/** Tar bort ett utflyktsmål. Utflykterna dit står kvar, med målets namn. */
export async function removeSite(db: Db, id: string): Promise<void> {
  await db.excursionSite.deleteMany({ where: { id } });
}

/** Förskolans egna punkter i kontrollen före avfärd. */
export async function saveOwnChecks(db: Db, checks: string[]): Promise<void> {
  const setup = await db.excursionSetup.findFirst();
  if (!setup) {
    if (checks.length) await db.excursionSetup.create({ data: { checks } });
  } else if (setup.checks.join("\n") !== checks.join("\n")) await db.excursionSetup.update({ where: { id: setup.id }, data: { checks } });
}

export type Start = {
  /** Ett sparat mål, eller null när målet bara är skrivet som text. */
  site: { id: string; name: string } | null;
  siteName: string;
  children: number;
  adults: number;
  /** Punkterna som bockades av, som de stod. */
  checks: string[];
  by: { id: string | null; name: string };
  source: "app" | "qr";
  /** Via QR-koden: hashen av mobilens nyckel. Samma nyckel en gång till ger utflykten som redan finns. */
  phoneKeyHash?: string | null;
  now?: Date;
};

export async function startExcursion(db: Db, s: Start): Promise<{ id: string; startedAt: Date }> {
  if (s.phoneKeyHash) {
    const same = await db.excursion.findFirst({ where: { phoneKeyHash: s.phoneKeyHash }, select: { id: true, startedAt: true } });
    if (same) return same;
  }
  return db.excursion.create({
    data: {
      siteId: s.site?.id ?? null, siteName: s.site?.name ?? s.siteName, children: s.children, adults: s.adults, checks: s.checks,
      leaderId: s.by.id, leaderName: s.by.name, source: s.source, phoneKeyHash: s.phoneKeyHash ?? null, startedAt: s.now ?? new Date(),
    },
    select: { id: true, startedAt: true },
  });
}

export type ReturnResult = { kind: "ok"; children: number } | { kind: "gone" } | { kind: "count"; children: number };

/**
 * Hemkomsten: hur många barn som räknades. Stämmer inte antalet måste det förklaras, annars sparas inget.
 * Utflykten hittas på sitt id (i appen) eller på mobilens nyckel (via QR-koden).
 */
export async function returnExcursion(db: Db, where: { id: string } | { phoneKeyHash: string }, input: { returned: number; note: string; byName: string }, now = new Date()): Promise<ReturnResult> {
  const row = await db.excursion.findFirst({ where: { ...where, returnedAt: null }, select: { id: true, children: true } });
  if (!row) return { kind: "gone" };
  if (countProblem(row.children, input.returned, input.note)) return { kind: "count", children: row.children };
  await db.excursion.update({ where: { id: row.id }, data: { returnedAt: now, returnedChildren: input.returned, note: input.returned === row.children ? "" : input.note, returnedByName: input.byName } });
  return { kind: "ok", children: row.children };
}

/** Tar bort en utflykt som lagts in fel. Den står kvar i ändringsloggen. */
export async function removeExcursion(db: Db, id: string): Promise<void> {
  await db.excursion.deleteMany({ where: { id } });
}
