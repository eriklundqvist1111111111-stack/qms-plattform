/**
 * Papperskorgen (docs/papperskorg.md). Ett ärende, ett dokument eller en åtgärd som tas bort ligger kvar i
 * databasen i 30 dagar med `deletedAt` satt, och kan återställas av en ansvarig. Spärren (scope.ts) lägger
 * själv till villkoret, så att det som ligger i papperskorgen inte syns någonstans i appen: ingen sida behöver
 * komma ihåg det. Det som hör till en borttagen rad (bilder, versioner, filer) följer med genom sin koppling.
 *
 * Bara papperskorgens egen sida, återställningen och rensningen läser med `withTrash`.
 */
import { AsyncLocalStorage } from "node:async_hooks";

/** Så länge ligger något kvar i papperskorgen. */
export const TRASH_DAYS = 30;

/** Tabeller med egen `deletedAt`. */
export const TRASH_MODELS: ReadonlySet<string> = new Set(["Report", "Document", "Action"]);

/** Tabeller som följer en annan rad i papperskorgen: villkoret som ska gälla för att raden ska synas. */
export const TRASH_PARENTS: Readonly<Record<string, Record<string, unknown>>> = {
  ReportPhoto: { report: { deletedAt: null } },
  DocumentVersion: { document: { deletedAt: null } },
  DocumentReader: { document: { deletedAt: null } },
  DocumentFile: { version: { document: { deletedAt: null } } },
  DocumentAck: { version: { document: { deletedAt: null } } },
  DocumentSignature: { version: { document: { deletedAt: null } } },
};

const g = globalThis as unknown as { qmsTrash?: AsyncLocalStorage<true> };
const storage = (g.qmsTrash ??= new AsyncLocalStorage<true>());

/** Kör `fn` så att också det som ligger i papperskorgen syns. Bara för papperskorgen själv. */
export function withTrash<T>(fn: () => Promise<T>): Promise<T> {
  return storage.run(true, () => Promise.resolve().then(fn));
}

/** Syns papperskorgens rader just nu? */
export const seesTrash = () => storage.getStore() === true;

/** Har tabellen något med papperskorgen att göra? */
export const hasTrash = (model: string) => TRASH_MODELS.has(model) || model in TRASH_PARENTS;

/** Villkoret (`where`) med papperskorgen bortvald. Ren funktion. */
export function hideTrash(model: string, where: Record<string, unknown>): Record<string, unknown> {
  if (TRASH_MODELS.has(model)) return { ...where, deletedAt: null };
  const parent = TRASH_PARENTS[model];
  if (!parent) return where;
  const and = Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : [];
  return { ...where, AND: [...and, parent] };
}

/** Dagen då det som togs bort `deletedAt` rensas för gott. */
export const purgeAt = (deletedAt: Date) => new Date(deletedAt.getTime() + TRASH_DAYS * 86_400_000);
/** Det som togs bort före den här tidpunkten ska rensas. */
export const purgeBefore = (now: Date) => new Date(now.getTime() - TRASH_DAYS * 86_400_000);
