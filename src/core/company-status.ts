/**
 * Kundens läge (docs/kunder.md): prov, aktiv, pausad eller avslutad. Ägaren sätter läget på ägarsidan. Ren
 * räkning utan databas.
 * - Prov och aktiv: allt fungerar. Har dagen i `activeUntil` passerat räknas företaget som pausat.
 * - Pausad: kunden kan logga in, läsa och hämta ut sina uppgifter, men inte ändra. QR-sidorna fungerar.
 * - Avslutad: ingen kommer in, och QR-sidorna finns inte.
 * Demoföretagen är alltid aktiva.
 */
export const STATUSES = ["TRIAL", "ACTIVE", "PAUSED", "CLOSED"] as const;
export type Status = (typeof STATUSES)[number];
export type Standing = "trial" | "active" | "paused" | "closed";

export type StatusFields = { status: Status; activeUntil: Date | null; isDemo: boolean };

/** Sista dagen gäller hela dagen ut (svensk tid räcker inte att räkna på här: en dags marginal åt kundens håll). */
function passed(until: Date, now: Date): boolean {
  return now.getTime() > until.getTime() + 86_400_000;
}

/** Hur företaget står just nu. */
export function standingOf(c: StatusFields, now: Date): Standing {
  if (c.isDemo) return "active";
  if (c.status === "CLOSED") return "closed";
  if (c.status === "PAUSED") return "paused";
  if (c.activeUntil && passed(c.activeUntil, now)) return "paused";
  return c.status === "TRIAL" ? "trial" : "active";
}

/**
 * Det den ansvariga ska få veta: provperioden går ut, företaget pausas en viss dag, eller är pausat.
 * Null när det inte finns något att säga.
 */
export function noticeOf(c: StatusFields, now: Date): { kind: "trial" | "warning" | "paused"; until: Date | null } | null {
  const standing = standingOf(c, now);
  if (standing === "paused") return { kind: "paused", until: null };
  if (standing === "trial") return { kind: "trial", until: c.activeUntil };
  if (standing === "active" && c.activeUntil && !c.isDemo) return { kind: "warning", until: c.activeUntil };
  return null;
}

/** Så många dagar i förväg räknas ett prov eller ett avtal som på väg att gå ut, på ägarsidan. */
export const SOON_DAYS = 30;

/**
 * Går företagets prov eller avtal ut inom kort? Bara för företag som fungerar som vanligt i dag: ett som redan
 * är pausat eller avslutat visas för sig.
 */
export function endsSoon(c: StatusFields, now: Date, days = SOON_DAYS): boolean {
  const standing = standingOf(c, now);
  if ((standing !== "trial" && standing !== "active") || !c.activeUntil) return false;
  return c.activeUntil.getTime() - now.getTime() <= days * 86_400_000;
}

/** Stämmer företaget med valet i listan? `soon`: går ut inom kort. Annars ett läge, eller alla. */
export function matchesFilter(c: StatusFields, show: string, now: Date): boolean {
  if (show === "soon") return endsSoon(c, now);
  if (show === "trial" || show === "active" || show === "paused" || show === "closed") return standingOf(c, now) === show;
  return true;
}
