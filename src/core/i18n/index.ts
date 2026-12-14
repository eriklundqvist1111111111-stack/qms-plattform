/**
 * Appens två språk. Språket väljs per företag (Company.language). Texterna är vanliga strängar, så att
 * de kan skickas till klientkomponenter. Modulerna har sina egna texter bredvid sin kod.
 */
import { en } from "./en";
import { sv } from "./sv";

export type Lang = "sv" | "en";
export type Messages = typeof sv;

export const LANGS: Lang[] = ["sv", "en"];
export const MESSAGES: Record<Lang, Messages> = { sv, en };

/** Språket i databasen (SV, EN) som appens språk. */
export function langOf(language: string | null | undefined): Lang {
  return language === "EN" || language === "en" ? "en" : "sv";
}

/** Fyller i platshållarna: fmt("Senast {day}.", { day: "5 dec" }). */
export function fmt(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (all, key: string) => (key in vars ? String(vars[key]) : all));
}

/** Platshållarna i en text, för att kontrollera att båda språken har samma. */
export function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();
}
