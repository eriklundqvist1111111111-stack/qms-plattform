/**
 * Byggklossen Register med datum (docs/moduler.md): något som gäller till en viss dag, t.ex. ett intyg,
 * ett avtal eller en kalibrering. Läget är alltid ett av fyra: gäller, går ut snart (inom enhetens
 * varningstid), har gått ut, eller gäller tills vidare. Rena funktioner, så att de går att testa utan databas.
 */
import { daysBetween } from "./dates";
import { fmt, type Messages } from "./i18n";

export type ExpiryKind = "valid" | "soon" | "expired" | "open";

export type Expiry = { kind: ExpiryKind; days: number | null };

/** Läget för ett slutdatum (ÅÅÅÅ-MM-DD). Sista dagen räknas som giltig. Null = gäller tills vidare. */
export function expiryStatus(expiresIso: string | null, today: string, warnDays: number): Expiry {
  if (!expiresIso) return { kind: "open", days: null };
  const days = daysBetween(today, expiresIso);
  return { kind: days < 0 ? "expired" : days <= warnDays ? "soon" : "valid", days };
}

/** Går det att lita på just nu? Det som har gått ut gäller inte. */
export function isValid(e: Expiry): boolean {
  return e.kind !== "expired";
}

export const EXPIRY_TONE: Record<ExpiryKind, "ok" | "brand" | "danger" | "neutral"> = { valid: "ok", soon: "brand", expired: "danger", open: "ok" };

/** Läget i ett ord, till en platta. */
export function expiryChip(e: Expiry, m: Messages["expiry"]): string {
  return e.kind === "expired" ? m.chipExpired : e.kind === "soon" ? m.chipSoon : m.chipValid;
}

/** Läget i en mening: "Gäller till 3 mars 2027", "Går ut 3 mars", "Gick ut 3 mars" eller "Gäller tills vidare". */
export function expiryText(e: Expiry, day: string, m: Messages["expiry"]): string {
  return e.kind === "open" ? m.open : fmt(e.kind === "expired" ? m.expired : e.kind === "soon" ? m.soon : m.valid, { day });
}

/** Antal per läge, till en sammanfattning. */
export function expiryCounts(list: Expiry[]): Record<ExpiryKind, number> {
  const out: Record<ExpiryKind, number> = { valid: 0, soon: 0, expired: 0, open: 0 };
  for (const e of list) out[e.kind]++;
  return out;
}
