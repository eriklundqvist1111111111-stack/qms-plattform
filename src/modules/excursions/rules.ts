/**
 * Reglerna för utflykter, som rena funktioner: kontrollen före avfärd, räkningen vid hemkomst och det som
 * skickas in. Det finns ingen regel i lag om hur många barn en vuxen får ha: appen visar talet, och
 * förskolan bedömer själv (docs/utflykter.md).
 */
import { z } from "zod";
import { dayKey, formatDay, formatStamp } from "@/core/format";
import type { Lang } from "@/core/i18n";
import type { ExcursionsContent } from "./content";
import type { ExcursionsMessages } from "./messages";

/** Högst så här många egna punkter i kontrollen före avfärd. */
export const MAX_OWN_CHECKS = 15;
/** Via QR-koden tas högst så här många utflykter emot per enhet på tio minuter. */
export const QR_MAX_PER_10_MIN = 20;
/** Nyckeln som mobilen själv skapar när en utflykt startas via QR-koden (crypto.randomUUID). */
export const PHONE_KEY = /^[A-Za-z0-9-]{20,60}$/;

export type CheckItem = { key: string; label: string };

/** Förskolans egna punkter ur en text med en punkt per rad: tomma rader och dubbletter tas bort. */
export function ownLines(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split("\n").map((l) => l.trim().slice(0, 200))) if (line && !out.includes(line)) out.push(line);
  return out.slice(0, MAX_OWN_CHECKS);
}

/** Kontrollen före avfärd: modulens punkter och sedan förskolans egna ("egen-1", "egen-2" …). */
export function departItems(content: ExcursionsContent, own: string[], lang: Lang): CheckItem[] {
  return [...content.checks.map((c) => ({ key: c.key, label: c.label[lang] })), ...own.map((label, i) => ({ key: `egen-${i + 1}`, label }))];
}

const text = (max: number) => z.string().trim().max(max, "errTooLong");
const count = (max: number, msg: string) => z.coerce.number({ error: msg }).int(msg).min(1, msg).max(max, msg);
const optional = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined);

/** Ett utflyktsmål. Har målet risker ska det stå hur förskolan gör med dem. */
export const siteSchema = (hazardKeys: string[]) =>
  z.object({
    name: z.string().trim().min(2, "errSiteName").max(100, "errSiteName"),
    hazards: z.array(z.string()).max(hazardKeys.length).refine((h) => h.every((k) => hazardKeys.includes(k)), "errSave"),
    measures: text(4000),
  }).refine((v) => v.hazards.length === 0 || v.measures.length >= 3, { message: "errMeasures", path: ["measures"] });

export type SiteInput = z.infer<ReturnType<typeof siteSchema>>;

/**
 * Avfärden: vart, hur många, och att allt i kontrollen är bockat. Vilka punkter som finns kommer från
 * servern (`keys`), aldrig från mobilen: mobilen skickar bara vilka som är bockade.
 */
export const departSchema = (keys: string[]) =>
  z.object({
    siteId: optional(40),
    siteName: optional(100),
    children: count(200, "errChildren"),
    adults: count(50, "errAdults"),
    checks: z.array(z.string()).max(60).refine((c) => keys.every((k) => c.includes(k)), "errChecks"),
  }).refine((v) => v.siteId || (v.siteName && v.siteName.length >= 2), { message: "errSite", path: ["siteId"] });

export const returnSchema = z.object({
  returned: z.coerce.number({ error: "errReturned" }).int("errReturned").min(0, "errReturned").max(200, "errReturned"),
  // Fältet finns bara i formuläret när antalet inte stämmer.
  note: text(1000).default(""),
});

/**
 * Räkningen vid hemkomst. Stämmer inte antalet måste det förklaras (t.ex. att ett barn blev hämtat på
 * vägen). Saknas ett barn gäller rutinen för försvunnet barn och 112, inte appen.
 */
export function countProblem(children: number, returned: number, note: string): boolean {
  return returned !== children && note.trim().length < 3;
}

/** Barn per vuxen, med en decimal när det behövs: "4,5" på svenska. */
export function perAdult(children: number, adults: number, lang: Lang): string {
  const n = Math.round((children / Math.max(1, adults)) * 10) / 10;
  return lang === "sv" ? String(n).replace(".", ",") : String(n);
}

/** En utflykt som började en tidigare dag och inte är avslutad: någon har glömt att räkna in barnen. */
export function isOverdue(e: { startedAt: Date; returnedAt: Date | null }, now: Date): boolean {
  return !e.returnedAt && dayKey(e.startedAt) < dayKey(now);
}

/** Klockslaget i svensk tid, och dagen framför när det inte var i dag: "09:30" eller "14 dec 09:30". */
export function whenText(d: Date, now: Date, lang: Lang): string {
  const clock = formatStamp(d).slice(11);
  return dayKey(d) === dayKey(now) ? clock : `${formatDay(d, now, lang)} ${clock}`;
}

type ErrorKey = { [K in keyof ExcursionsMessages]: K extends `err${string}` ? K : never }[keyof ExcursionsMessages];

/** Det första felet i ett formulär, på användarens språk. */
export function firstError(e: z.ZodError, m: ExcursionsMessages): string {
  const key = e.issues[0]?.message as ErrorKey | undefined;
  return (key && m[key]) || m.errSave;
}
