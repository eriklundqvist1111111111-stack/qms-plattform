/**
 * Modulen ur databasen. Allt går genom spärren (src/core/db.ts), så bara den aktuella enhetens utflyktsmål
 * och utflykter syns.
 */
import "server-only";
import { prisma } from "@/core/db";
import { byName } from "@/core/sort";
import type { Lang } from "@/core/i18n";
import type { ExcursionsContent } from "./content";
import type { SiteView } from "./depart-form";
import type { ExcursionsMessages } from "./messages";
import { departItems, departSchema, firstError, isOverdue, QR_MAX_PER_10_MIN, type CheckItem } from "./rules";

export type Site = { id: string; name: string; hazards: string[]; measures: string };

const SITE = { id: true, name: true, hazards: true, measures: true } as const;

/** Utflyktsmålen, i bokstavsordning. */
export async function loadSites(): Promise<Site[]> {
  return byName(await prisma.excursionSite.findMany({ select: SITE }));
}

export async function loadSite(id: string): Promise<Site | null> {
  return prisma.excursionSite.findFirst({ where: { id }, select: SITE });
}

/** Förskolans egna punkter i kontrollen före avfärd. */
export async function loadOwnChecks(): Promise<string[]> {
  return (await prisma.excursionSetup.findFirst({ select: { checks: true } }))?.checks ?? [];
}

type Row = Awaited<ReturnType<typeof rows>>[number];

function rows(where: object, take?: number) {
  return prisma.excursion.findMany({ where, orderBy: { startedAt: "desc" }, take, include: { leader: { select: { name: true } } } });
}

export type LoadedExcursion = Omit<Row, "leader" | "phoneKeyHash"> & { overdue: boolean; leaderShown: string };

function loaded(e: Row, now: Date): LoadedExcursion {
  const { leader, phoneKeyHash: _key, ...rest } = e;
  return { ...rest, overdue: isOverdue(e, now), leaderShown: leader?.name ?? e.leaderName };
}

/** Utflykterna som pågår, de äldsta först: en som inte är avslutad sedan i går ska synas överst. */
export async function loadOngoing(now = new Date()): Promise<LoadedExcursion[]> {
  return (await rows({ returnedAt: null })).map((e) => loaded(e, now)).reverse();
}

/** De senaste avslutade utflykterna. */
export async function loadRecent(take = 20, now = new Date()): Promise<LoadedExcursion[]> {
  return (await rows({ returnedAt: { not: null } }, take)).map((e) => loaded(e, now));
}

export async function loadExcursion(id: string, now = new Date()): Promise<LoadedExcursion | null> {
  const row = (await rows({ id }))[0];
  return row ? loaded(row, now) : null;
}

/** Utflykterna under en period, de äldsta först. Till revisionsmappen. */
export async function excursionsBetween(range: { gte: Date; lt: Date }, now = new Date()): Promise<LoadedExcursion[]> {
  return (await rows({ startedAt: range })).map((e) => loaded(e, now)).reverse();
}

/** Läget i korthet: mål, utflykter sedan en tidpunkt, och de som pågår. */
export async function counts(since: Date, now = new Date()): Promise<{ sites: number; excursions: number; ongoing: number; overdue: number }> {
  const [sites, excursions, open] = await Promise.all([
    prisma.excursionSite.count(),
    prisma.excursion.count({ where: { startedAt: { gte: since } } }),
    prisma.excursion.findMany({ where: { returnedAt: null }, select: { startedAt: true, returnedAt: true } }),
  ]);
  return { sites, excursions, ongoing: open.length, overdue: open.filter((e) => isOverdue(e, now)).length };
}

/** Har det startats för många utflykter via QR-koden på kort tid? Ett skydd mot att sidan missbrukas. */
export async function tooManyQrStarts(now = new Date()): Promise<boolean> {
  return (await prisma.excursion.count({ where: { source: "qr", startedAt: { gte: new Date(now.getTime() - 10 * 60_000) } } })) >= QR_MAX_PER_10_MIN;
}

/** Det formuläret före avfärd visar: målen med sina risker, och kontrollens punkter. */
export async function departView(content: ExcursionsContent, lang: Lang): Promise<{ sites: SiteView[]; checks: CheckItem[] }> {
  const [sites, own] = await Promise.all([loadSites(), loadOwnChecks()]);
  const hazard = (key: string) => content.hazards.find((h) => h.key === key);
  return {
    sites: sites.map((s) => ({ id: s.id, name: s.name, measures: s.measures, hazards: s.hazards.flatMap((k) => { const h = hazard(k); return h ? [{ label: h.label[lang], tip: h.tip[lang] }] : []; }) })),
    checks: departItems(content, own, lang),
  };
}

export type Departure = { site: { id: string; name: string } | null; siteName: string; children: number; adults: number; checks: string[] };

/**
 * Läser formuläret före avfärd. Kontrollens punkter och målet hämtas ur databasen: mobilen skickar bara
 * vilka punkter som är bockade och vilket mål som är valt.
 */
export async function readDeparture(form: FormData, content: ExcursionsContent, lang: Lang, m: ExcursionsMessages): Promise<{ error: string } | { data: Departure }> {
  const items = departItems(content, await loadOwnChecks(), lang);
  const str = (k: string) => { const v = form.get(k); return typeof v === "string" ? v : undefined; };
  const parsed = departSchema(items.map((i) => i.key)).safeParse({ siteId: str("siteId"), siteName: str("siteName"), children: str("children"), adults: str("adults"), checks: form.getAll("checks").filter((v): v is string => typeof v === "string") });
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const site = parsed.data.siteId ? await prisma.excursionSite.findFirst({ where: { id: parsed.data.siteId }, select: { id: true, name: true } }) : null;
  if (!site && !parsed.data.siteName) return { error: m.errSite };
  return { data: { site, siteName: site?.name ?? parsed.data.siteName!, children: parsed.data.children, adults: parsed.data.adults, checks: items.map((i) => i.label) } };
}
