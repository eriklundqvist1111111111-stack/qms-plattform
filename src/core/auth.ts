/**
 * Inloggning med e-post och lösenord. Sessionsnyckeln ligger i en httpOnly-kaka; i databasen sparas
 * bara en hash av den. Publika sidor (QR-koder och inbjudan) använder aldrig inloggningen.
 */
import "server-only";
import type { User } from "@prisma/client";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { accessOf, type AccessMap } from "./access";
import { noticeOf, standingOf } from "./company-status";
import { levelsOf, type LevelMap } from "./levels";
import { planOf, type Plan } from "./plan";
import { prisma } from "./db";
import { langOf, type Lang } from "./i18n";
import { canWrite, isAdmin } from "./roles";
import { ScopeError, unscoped } from "./scope";
import { themeOf, type ThemeColors } from "./theme";
import { hashToken, newToken } from "./tokens";
import { twoStepAvailable } from "./two-step";

export const SESSION_COOKIE = "qms_session";
const SESSION_HOURS = 12;
/** Enheten personen senast arbetade på (radens id), så att samma enhet öppnas vid nästa inloggning. Ingen hemlighet. */
export const UNIT_COOKIE = "qms_unit";

export type SessionUser = Pick<User, "id" | "name" | "role" | "unitId" | "accountId"> & {
  email: string;
  unitName: string;
  companyId: string;
  companyName: string;
  isDemo: boolean;
  /** Appens språk för företaget. */
  lang: Lang;
  /** Nycklarna för företagets påslagna moduler. */
  modules: string[];
  /** Företagets branschpaket (src/packs/registry.ts). */
  pack: string;
  /** Nivån per modul (src/core/levels.ts): bara det som är Utökad. Tomt = Enkel överallt. */
  levels: LevelMap;
  /** Avtalet (src/core/plan.ts): vilka moduler som ingår. Null = allt ingår. */
  plan: Plan | null;
  /** Behörighet per roll och modul (src/core/access.ts). Tomt = som från början. */
  access: AccessMap;
  /** Företaget laddar upp dokumentens filer till appen (docs/dokument.md). Avstängt från början. */
  fileUpload: boolean;
  /** Företagets eget utseende, eller null för standarden. */
  theme: ThemeColors | null;
  /** När logotypen byttes (src/core/logo.ts), eller null när företaget inte har någon. */
  logoAt: number | null;
  /** Inne med en läslänk (src/core/read-links.ts): när länken slutar gälla. Annars null. */
  readLinkUntil: number | null;
  /**
   * Företaget är pausat (docs/kunder.md): alla är läsare tills ägaren slår på det igen. `role` är då READER.
   */
  paused: boolean;
  /** Pausat, och personen är egentligen ansvarig: får hämta ut företagets uppgifter (revisionsmappen). */
  pausedAdmin: boolean;
  /** Det den ansvariga ska få veta om företagets läge: provperiod eller varning, med sista dagen. Annars null. */
  notice: { kind: "trial" | "warning"; until: number | null } | null;
  /** Personen har tvåstegsinloggning påslagen (docs/sakerhet.md). */
  twoStep: boolean;
  /** Företaget kräver tvåstegsinloggning av ansvariga, och den här ansvariga har inte slagit på det än. */
  mustTwoStep: boolean;
};

/** Skapar en session för användaren och sätter kakan. `until`: sessionen gäller inte längre än så (en läslänk). */
export async function startSession(userId: string, until?: Date): Promise<void> {
  const token = newToken();
  const latest = new Date(Date.now() + SESSION_HOURS * 3_600_000);
  const expiresAt = until && until < latest ? until : latest;
  await prisma.session.create({ data: { id: hashToken(token), userId, expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/**
 * Byter raden (enheten) i den inloggades session, utan ny inloggning. Sessionen gäller lika länge som förut.
 * Den som anropar har kontrollerat att raden är personens egen (`switchTo` i accounts.ts).
 */
export async function moveSession(userId: string): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return;
  await prisma.session.updateMany({ where: { id: hashToken(token) }, data: { userId } });
  store.set(UNIT_COOKIE, userId, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 365 * 86_400 });
}

/** Raden som valdes senast i den här webbläsaren, till inloggningen. */
export async function lastUnitChoice(): Promise<string | null> {
  return (await cookies()).get(UNIT_COOKIE)?.value ?? null;
}

/** Loggar ut personen överallt utom i den här webbläsaren, t.ex. när lösenordet byts. */
export async function endOtherSessions(accountId: string): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  await prisma.session.deleteMany({ where: { user: { accountId }, ...(token ? { id: { not: hashToken(token) } } : {}) } });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { id: hashToken(token) } });
  store.delete(SESSION_COOKIE);
}

/** Den inloggade, eller null. En gång per förfrågan. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await unscoped(() =>
    prisma.session.findUnique({ where: { id: hashToken(token) }, include: { user: { include: { unit: { include: { company: true } }, account: true, readLink: { select: { expiresAt: true, revokedAt: true } } } } } }),
  );
  if (!session || session.expiresAt < new Date()) return null;
  // En läslänks användare är avstängd som vanlig användare, och gäller bara så länge länken gäller.
  const link = session.user.readLink;
  if (link ? link.revokedAt !== null || link.expiresAt < new Date() || session.user.role !== "READER" : !session.user.active) return null;
  const { id, name, role: realRole, unitId, unit, accountId, account } = session.user;
  // Enheten och inloggningen ska höra till samma företag.
  if (account.companyId !== unit.companyId) return null;
  const company = unit.company;
  // Kundens läge (docs/kunder.md): ett avslutat företag kommer ingen in i, och i ett pausat är alla läsare.
  const now = new Date();
  const standing = standingOf(company, now);
  if (standing === "closed") return null;
  const paused = standing === "paused";
  const role = paused ? "READER" : realRole;
  const notice = noticeOf(company, now);
  return {
    id, name, role, unitId, accountId, email: account.email, unitName: unit.name, companyId: company.id, companyName: company.name,
    isDemo: company.isDemo, lang: langOf(company.language), modules: company.modules, pack: company.pack, access: accessOf(company.access), levels: levelsOf(company.levels), plan: planOf(company.included), fileUpload: company.fileUpload, theme: themeOf(company.theme), logoAt: company.logoAt?.getTime() ?? null,
    readLinkUntil: link ? link.expiresAt.getTime() : null,
    paused, pausedAdmin: paused && isAdmin(realRole) && !link,
    notice: notice && notice.kind !== "paused" && isAdmin(realRole) && !link ? { kind: notice.kind, until: notice.until?.getTime() ?? null } : null,
    twoStep: account.twoStepAt !== null,
    mustTwoStep: company.requireTwoStep && isAdmin(realRole) && account.twoStepAt === null && !company.isDemo && !link && twoStepAvailable(),
  };
});

/** Enheten för spärren (db.ts) när ett anrop inte ligger i `withUnit`. */
export async function currentUnitId(): Promise<string> {
  const user = await getSessionUser();
  if (!user) throw new ScopeError("Ingen enhet vald: ingen inloggning.");
  return user.unitId;
}

/**
 * Kräver inloggning, annars till inloggningen. `admin`: bara ansvariga. `write`: inte läsare (varje
 * åtgärd som ändrar något kräver det).
 */
export async function requireUser(opts: { admin?: boolean; write?: boolean; pausedToo?: boolean } = {}): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  // Krävs tvåstegsinloggning går inget annat att göra förrän det är påslaget (sidan /two-step kräver inte det här).
  if (user.mustTwoStep) redirect("/two-step");
  // `pausedToo`: den ansvariga i ett pausat företag släpps också in. Bara för att hämta ut företagets uppgifter.
  if (opts.admin && !isAdmin(user.role) && !(opts.pausedToo && user.pausedAdmin)) redirect("/overview");
  if (opts.write && !canWrite(user.role)) redirect("/overview");
  return user;
}
