/**
 * Behörighet per roll och modul (docs/grunden.md): för varje roll och modul väljer den ansvariga en av tre
 * nivåer. Sparas på företaget (Company.access), och gäller alla enheter. Rena funktioner.
 *
 * - "none": rollen ser inte modulen. Den finns inte i menyn, och sidorna går inte att öppna.
 * - "read": rollen ser modulen, men ändrar inget där.
 * - "write": rollen arbetar i modulen.
 *
 * Den ansvariga har alltid allt. Utan något sparat gäller det som alltid har gällt: personal och skyddsombud
 * arbetar, läsaren ser. En läsare kan aldrig få arbeta.
 */
import type { Role } from "./roles";

export const LEVELS = ["none", "read", "write"] as const;
export type Level = (typeof LEVELS)[number];
/** Rollerna som går att ställa in. Den ansvariga har alltid allt. */
export const ACCESS_ROLES: Role[] = ["STAFF", "SAFETY_REP", "READER"];
export type AccessMap = Partial<Record<Role, Record<string, Level>>>;

/** Nivån en roll har utan att något är valt. */
export function defaultLevel(role: Role): Level {
  return role === "READER" ? "read" : "write";
}

/** Det högsta en roll kan få. */
export function maxLevel(role: Role): Level {
  return role === "READER" ? "read" : "write";
}

/** Det som är sparat, kontrollerat: okända roller, nycklar och nivåer tas bort. */
export function accessOf(raw: unknown): AccessMap {
  const out: AccessMap = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const role of ACCESS_ROLES) {
    const row = (raw as Record<string, unknown>)[role];
    if (!row || typeof row !== "object" || Array.isArray(row)) continue;
    const levels: Record<string, Level> = {};
    for (const [key, level] of Object.entries(row)) if (/^[a-z][a-z0-9-]{1,40}$/.test(key) && (LEVELS as readonly unknown[]).includes(level)) levels[key] = level as Level;
    if (Object.keys(levels).length) out[role] = levels;
  }
  return out;
}

/** Nivån rollen har i modulen. */
export function levelFor(role: Role, key: string, access: AccessMap): Level {
  if (role === "ADMIN") return "write";
  const chosen = access[role]?.[key] ?? defaultLevel(role);
  return chosen === "write" && maxLevel(role) === "read" ? "read" : chosen;
}

export function canSee(role: Role, key: string, access: AccessMap): boolean {
  return levelFor(role, key, access) !== "none";
}

/**
 * Rollen personen har inne i en modul: den som bara får se är en läsare där. Modulens sidor frågar som
 * vanligt efter rollen, och visar då inga knappar för att ändra.
 */
export function roleIn(role: Role, key: string, access: AccessMap): Role {
  return role !== "ADMIN" && levelFor(role, key, access) === "read" ? "READER" : role;
}

/** Kartan med en ny nivå. Det som är som från början sparas inte, så att kartan bara har det som är ändrat. */
export function withLevel(access: AccessMap, role: Role, key: string, level: Level): AccessMap | null {
  if (!ACCESS_ROLES.includes(role) || !(LEVELS as readonly string[]).includes(level)) return null;
  if (level === "write" && maxLevel(role) !== "write") return null;
  const out: AccessMap = {};
  for (const r of ACCESS_ROLES) {
    const row = { ...(access[r] ?? {}) };
    if (r === role) {
      if (level === defaultLevel(role)) delete row[key];
      else row[key] = level;
    }
    if (Object.keys(row).length) out[r] = row;
  }
  return out;
}
