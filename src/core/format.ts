/** Datum i svensk tid, på appens språk. */
import type { Lang } from "./i18n";

const TZ = "Europe/Stockholm";
const LOCALE: Record<Lang, string> = { sv: "sv-SE", en: "en-GB" };

/** Dagen som text, t.ex. "2026-12-05". Används för att jämföra dagar och i datumfält. */
export function dayKey(d: Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Tidpunkten då en dag (ÅÅÅÅ-MM-DD) börjar i svensk tid. Sverige ligger en eller två timmar före UTC. */
export function dayStart(iso: string): Date {
  const utc = new Date(`${iso}T00:00:00Z`).getTime();
  const summer = new Date(utc - 2 * 3_600_000);
  return dayKey(summer) === iso ? summer : new Date(utc - 3_600_000);
}

/** T.ex. "5 dec" (engelska: "5 Dec"), med år när det inte är i år: "5 dec 2027". */
export function formatDay(d: Date, now = new Date(), lang: Lang = "sv"): string {
  const sameYear = dayKey(d).slice(0, 4) === dayKey(now).slice(0, 4);
  return new Intl.DateTimeFormat(LOCALE[lang], { timeZone: TZ, day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) })
    .format(d)
    .replace(".", "");
}

/** T.ex. "Lördag 5 december" (engelska: "Saturday 5 December"). */
export function formatToday(now = new Date(), lang: Lang = "sv"): string {
  const s = new Intl.DateTimeFormat(LOCALE[lang], { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(now).replace(",", "");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Datumet i två delar till en datumruta: månaden kort med versaler ("DEC") och dagen ("23"). */
export function dayParts(d: Date, lang: Lang = "sv"): { month: string; day: string } {
  const month = new Intl.DateTimeFormat(LOCALE[lang], { timeZone: TZ, month: "short" }).format(d).replace(".", "").toUpperCase();
  return { month, day: new Intl.DateTimeFormat(LOCALE[lang], { timeZone: TZ, day: "numeric" }).format(d) };
}

/** Försenad: dagen har passerat (samma dag räknas inte som försenad). */
export function isOverdue(due: Date | null, now = new Date()): boolean {
  return !!due && dayKey(due) < dayKey(now);
}

/** Ett datum från ett datumfält (ÅÅÅÅ-MM-DD), mitt på dagen så att tidszonen inte flyttar dagen. */
export function parseDay(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T12:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Tidpunkten i svensk tid: "2026-12-13 16:41". Samma på båda språken, så att loggen går att jämföra. */
export function formatStamp(d: Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .format(d)
    .replace(",", "");
}
