/**
 * Avtalet (docs/kunder.md): vilka moduler som ingår för en kund. Ägaren bestämmer det på ägarsidan, och kundens
 * ansvariga slår av och på bland dem under Inställningar → Moduler. Det som inte ingår syns bara där, märkt
 * *Ingår inte*: aldrig i menyn, på översikten eller någon annanstans i arbetet.
 *
 * Tomt (null) betyder att **allt ingår**, också moduler som byggs senare. Så är det för kunder som fanns innan
 * avtalet fanns, och för demon. Nivån Utökad (src/core/levels.ts) tilldelas för sig. Ren räkning utan databas.
 */
export type Plan = { modules: string[]; extended: string[] };

const KEY = /^[a-z]{2,30}$/;
const keys = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((k): k is string => typeof k === "string" && KEY.test(k)))] : []);

/** Läser det sparade värdet. Null = allt ingår. */
export function planOf(raw: unknown): Plan | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const modules = keys(r.modules);
  // Utökad kan bara ingå för en modul som ingår.
  return { modules, extended: keys(r.extended).filter((k) => modules.includes(k)) };
}

/** Företaget som det ser ut för den inloggade: `plan` är avtalet (Company.included, läst med `planOf`). */
type Company = { isDemo?: boolean; plan?: Plan | null };

/** Ingår modulen i avtalet? Demon har alltid allt. */
export function isIncluded(company: Company, key: string): boolean {
  return company.isDemo || !company.plan || company.plan.modules.includes(key);
}

/** Ingår nivån Utökad för modulen? */
export function extendedIncluded(company: Company, key: string): boolean {
  return company.isDemo || !company.plan || company.plan.extended.includes(key);
}

/** De påslagna modulerna som fortfarande ingår, i samma ordning. Till när avtalet ändras. */
export function prunedModules(modules: string[], plan: Plan | null): string[] {
  return plan ? modules.filter((k) => plan.modules.includes(k)) : modules;
}

/** Nivåerna som fortfarande ingår. Null = Enkel överallt. Till när avtalet ändras. */
export function prunedLevels(levels: Record<string, "extended">, plan: Plan | null): Record<string, "extended"> | null {
  const next = plan ? Object.fromEntries(Object.entries(levels).filter(([k]) => plan.extended.includes(k))) : levels;
  return Object.keys(next).length ? (next as Record<string, "extended">) : null;
}

/**
 * Avtalet från ägarens formulär: `all` = allt ingår. Annars de valda modulerna, i registrets ordning, och
 * Utökad bara för moduler som är valda och har en utökad nivå. Okända nycklar tas bort.
 */
export function planFrom(input: { all: boolean; modules: string[]; extended: string[] }, known: { key: string; extended?: unknown }[]): Plan | null {
  if (input.all) return null;
  const modules = known.filter((m) => input.modules.includes(m.key)).map((m) => m.key);
  return { modules, extended: known.filter((m) => m.extended && modules.includes(m.key) && input.extended.includes(m.key)).map((m) => m.key) };
}
