/**
 * Läslänkar (docs/grunden.md): en tidsbegränsad inloggning som läsare, till en revisor eller inspektör som
 * inte ska ha ett eget konto. Den ansvariga skapar länken och skickar den vidare. Bara en hash av nyckeln
 * sparas, så länken visas en enda gång.
 *
 * Länken har en egen användare med rollen Läsare. Den är avstängd som vanlig användare: den kan inte logga
 * in med lösenord, får ingen e-post och syns inte bland dem som kan få ansvar för något. Den gäller bara
 * genom länken, så länge länken gäller.
 */
import { z } from "zod";
import { audited, type Db } from "./audit";
import { prisma } from "./db";
import { unscoped, withUnit } from "./scope";
import { hashToken, newToken } from "./tokens";

export const READ_LINK_DEFAULT_DAYS = 14;
export const READ_LINK_MAX_DAYS = 90;
/** Så många länkar kan gälla samtidigt på en enhet. */
export const READ_LINK_MAX_ACTIVE = 20;

export type ReadLinkState = "active" | "expired" | "revoked";

export function readLinkState(link: { expiresAt: Date; revokedAt: Date | null }, now = new Date()): ReadLinkState {
  return link.revokedAt ? "revoked" : link.expiresAt <= now ? "expired" : "active";
}

/** Vem länken är till, och hur många dagar den gäller. Felen är nycklar till texterna. */
export const readLinkSchema = z.object({
  name: z.string().trim().min(2, "errName").max(100, "errName"),
  days: z.string().trim().refine((v) => /^\d{1,2}$/.test(v) && Number(v) >= 1 && Number(v) <= READ_LINK_MAX_DAYS, "errDays").transform(Number),
});
export type ReadLinkInput = z.infer<typeof readLinkSchema>;

/**
 * Skapar en läslänk, med sin egen läsare. Svarar med nyckeln, som bara finns här: i databasen sparas en
 * hash. Körs i en ändring (`asUser`) för enheten. Svarar "full" när för många länkar redan gäller.
 */
export async function createReadLink(db: Db, by: { name: string; companyId: string }, input: ReadLinkInput, now = new Date()): Promise<{ token: string; expiresAt: Date } | "full"> {
  if ((await db.readLink.count({ where: { revokedAt: null, expiresAt: { gt: now } } })) >= READ_LINK_MAX_ACTIVE) return "full";
  const token = newToken();
  const expiresAt = new Date(now.getTime() + input.days * 86_400_000);
  // En inloggning som inte går att använda: adressen finns inte, och lösenordet är inget giltigt lösenord.
  const email = `lasare-${newToken().toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 16)}@lank.invalid`;
  const account = await db.account.create({ data: { companyId: by.companyId, email, passwordHash: `!${newToken()}` } });
  const user = await db.user.create({ data: { accountId: account.id, name: input.name, role: "READER", active: false, notifyReminders: false, notifyWeekly: false, notifyReports: false } });
  await db.readLink.create({ data: { userId: user.id, name: input.name, tokenHash: hashToken(token), expiresAt, createdByName: by.name } });
  return { token, expiresAt };
}

/**
 * Återkallar en länk: den går inte att öppna igen. Svarar med länkens användare, så att den som anropar
 * kan avsluta inloggningar som pågår (sessionerna är en gemensam tabell), eller null om länken inte fanns.
 */
export async function revokeReadLink(db: Db, id: string, now = new Date()): Promise<string | null> {
  const link = await db.readLink.findFirst({ where: { id }, select: { id: true, userId: true, revokedAt: true } });
  if (!link) return null;
  if (!link.revokedAt) await db.readLink.update({ where: { id: link.id }, data: { revokedAt: now } });
  return link.userId;
}

/**
 * Öppnar en länk: finns den, gäller den och är dess användare fortfarande en läsare? Varje gång den
 * öppnas står det i ändringsloggen, med namnet länken är till. Svarar med vem som ska loggas in och hur länge.
 */
export async function openReadLink(token: string, now = new Date()): Promise<{ userId: string; expiresAt: Date } | null> {
  if (!token || token.length > 100) return null;
  const link = await unscoped(() => prisma.readLink.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: { select: { role: true } } } }));
  // Rollen kontrolleras här också: länken ska aldrig kunna ge mer än att läsa.
  if (!link || readLinkState(link, now) !== "active" || link.user.role !== "READER") return null;
  await withUnit(link.unitId, () => audited({ id: null, name: link.name, email: null }, (db) => db.readLink.update({ where: { id: link.id }, data: { lastUsedAt: now, uses: { increment: 1 } } })));
  return { userId: link.userId, expiresAt: link.expiresAt };
}

/** Enhetens länkar, de nyaste först. Körs inom enheten. */
export async function listReadLinks() {
  return prisma.readLink.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, name: true, expiresAt: true, revokedAt: true, lastUsedAt: true, uses: true, createdByName: true, createdAt: true } });
}
