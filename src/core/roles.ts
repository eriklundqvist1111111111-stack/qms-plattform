/**
 * Rollerna i grunden (docs/grunden.md). Behörighet per roll och modul kommer i ett senare steg; tills dess
 * gäller de här reglerna i hela appen.
 */
export type Role = "ADMIN" | "STAFF" | "SAFETY_REP" | "READER";

export const ROLES: Role[] = ["ADMIN", "STAFF", "SAFETY_REP", "READER"];

/** Läsaren ser allt men ändrar inget. */
export function canWrite(role: Role): boolean {
  return role !== "READER";
}

/** Användare, moduler och företagets inställningar. */
export function isAdmin(role: Role): boolean {
  return role === "ADMIN";
}

/** Ändringsloggen: den ansvariga och läsaren (t.ex. en revisor). */
export function canReadLog(role: Role): boolean {
  return role === "ADMIN" || role === "READER";
}
