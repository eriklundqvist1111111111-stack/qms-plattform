/**
 * Tal som människor skriver och läser dem: mätvärden i loggarna och vid leveranser. Rena funktioner.
 */
import type { Lang } from "./i18n";

/**
 * Ett värde som det skrivs: med komma eller punkt, och med vanligt eller långt minustecken. Högst sex
 * siffror före och två efter kommat. Null om det inte är ett tal.
 */
export function parseValue(text: string): number | null {
  const t = text.trim().replace(/\s/g, "").replace(",", ".").replace(/^[−–]/, "-").replace(/^\+/, "");
  return /^-?\d{1,6}(\.\d{1,2})?$/.test(t) ? Number(t) : null;
}

/** Värdet som det visas: komma på svenska, och ett riktigt minustecken. */
export function formatValue(v: number, lang: Lang): string {
  const text = String(Math.round(v * 100) / 100);
  return (lang === "sv" ? text.replace(".", ",") : text).replace("-", "−");
}

export function valueText(v: number, measure: string, lang: Lang): string {
  return measure ? `${formatValue(v, lang)} ${measure}` : formatValue(v, lang);
}

export type Limits = { min: number | null; max: number | null };

export function withinLimits(v: number, { min, max }: Limits): boolean {
  return (min === null || v >= min) && (max === null || v <= max);
}

/** En text mitt i en mening: liten bokstav först, men resten (t.ex. enheten °C) som den är. */
export function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
