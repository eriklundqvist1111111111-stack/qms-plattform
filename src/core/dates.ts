/**
 * Datum utan klockslag, som text "ÅÅÅÅ-MM-DD". I databasen ligger de som DATE (midnatt UTC).
 * "I dag" räknas i svensk tid, så att något inte blir försenat ett par timmar för tidigt.
 */

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(s: string): boolean {
  if (!ISO.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Dagens datum i Sverige. */
export function todayIso(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function toIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function fromIso(s: string): Date {
  return new Date(`${s}T00:00:00Z`);
}

/** Lägger till månader. Finns inte dagen i målmånaden blir det månadens sista dag (31 jan + 1 = 28/29 feb). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  const total = y * 12 + (m - 1) + months;
  const ty = Math.floor(total / 12);
  const tm = total - ty * 12;
  const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  return toIso(new Date(Date.UTC(ty, tm, Math.min(d, last))));
}

/** Antal dagar från `from` till `to` (negativt om `to` har passerat). */
export function daysBetween(from: string, to: string): number {
  return Math.round((fromIso(to).getTime() - fromIso(from).getTime()) / 86_400_000);
}

export type DateStatus = { kind: "late" | "soon" | "planned"; days: number };

/** Läget för ett datum: försenat, snart (inom varningstiden) eller planerat. */
export function dateStatus(dueIso: string, today: string, warnDays: number): DateStatus {
  const days = daysBetween(today, dueIso);
  return { kind: days < 0 ? "late" : days <= warnDays ? "soon" : "planned", days };
}
