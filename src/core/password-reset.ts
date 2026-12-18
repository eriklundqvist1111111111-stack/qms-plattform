/**
 * Glömt lösenord via e-post (docs/kunder.md). Den som har glömt sitt lösenord skriver sin e-post och får en länk
 * att välja ett nytt med. Länken är samma sorts länk som en inbjudan, men gäller bara en timme.
 *
 * - Svaret till den som frågar är alltid detsamma, så att det inte går att ta reda på vilka adresser som finns.
 * - Högst ett mejl per konto och kvart. Flera försök ger inte fler länkar, och den första länken gäller kvar.
 * - Högst trettio mejl i timmen för hela tjänsten: den som matar in många adresser kan inte få appen att
 *   skicka mejl till alla. Slår taket till sparas ett larm till ägarsidan.
 * - Länken i mejlet byggs bara från APP_URL, aldrig från adressen i förfrågan: annars kunde någon få länken
 *   att peka på en annan sajt. Utan APP_URL och e-post skickas inget.
 * - Inget skickas till demon, till ett avslutat företag eller till den som är inne med en läslänk.
 */
import "server-only";
import { recordError } from "./alarms";
import { audited, SYSTEM } from "./audit";
import { standingOf } from "./company-status";
import { prisma } from "./db";
import { appUrl, emailConfigured, sendEmail } from "./email";
import { fmt, langOf, MESSAGES } from "./i18n";
import { createInvitation } from "./invitations";
import { unscoped, withUnit } from "./scope";

export const RESET_MINUTES = 60;
const SLOT_MINUTES = 15;
/** Så många mejl om nytt lösenord skickas som mest per timme, för alla konton tillsammans. */
export const RESET_MAX_PER_HOUR = 30;

/** Går det att skicka en länk över huvud taget? Annars får den som frågar veta att hen ska vända sig till sin ansvariga. */
export function resetAvailable(): boolean {
  return emailConfigured() && appUrl() !== "";
}

export type ResetResult = { status: "sent" | "none" | "limited" | "off"; token?: string };

/**
 * Skickar en länk för nytt lösenord, om adressen hör till någon som kan logga in. `token` lämnas bara ut till
 * den som anropar härifrån servern (testerna): den visas aldrig för den som frågar.
 */
export async function requestReset(email: string, now = new Date(), opts: { force?: boolean } = {}): Promise<ResetResult> {
  if (!opts.force && !resetAvailable()) return { status: "off" };
  const address = email.trim().toLowerCase().slice(0, 200);
  if (!address) return { status: "none" };
  const account = await unscoped(() =>
    prisma.account.findUnique({
      where: { email: address },
      select: { id: true, email: true, passwordHash: true, company: { select: { name: true, language: true, isDemo: true, status: true, activeUntil: true } }, users: { where: { active: true, readLink: null }, select: { id: true, unitId: true }, orderBy: { createdAt: "asc" }, take: 1 } },
    }),
  );
  const user = account?.users[0];
  if (!account || !user || account.company.isDemo || standingOf(account.company, now) === "closed") return { status: "none" };
  // Taket för hela tjänsten räknas över alla enheter.
  const recent = await unscoped(() => prisma.emailLog.count({ where: { key: { startsWith: "reset:" }, createdAt: { gte: new Date(now.getTime() - 3_600_000), lte: now } } }));
  if (recent >= RESET_MAX_PER_HOUR) {
    await recordError({ kind: "action", place: "/login/forgot", message: "Taket för mejl om nytt lösenord är nått: fler skickas inte den här timmen." });
    return { status: "limited" };
  }
  const key = `reset:${account.id}:${Math.floor(now.getTime() / (SLOT_MINUTES * 60_000))}`;
  return withUnit(user.unitId, async () => {
    // Redan skickat den här kvarten: ingen ny länk, så att den som finns fortsätter att gälla.
    if (await prisma.emailLog.findFirst({ where: { key }, select: { id: true } })) return { status: "limited" as const };
    // Den som inte har valt något lösenord än får en vanlig inbjudan.
    const token = await audited(SYSTEM, (db) => createInvitation(db, user.id, now, account.passwordHash !== "", RESET_MINUTES));
    const m = MESSAGES[langOf(account.company.language)].forgot;
    const link = `${appUrl()}/invite/${token}`;
    await sendEmail({ key, to: account.email, subject: fmt(m.mailSubject, { app: MESSAGES[langOf(account.company.language)].app.short }), text: fmt(m.mailText, { link, minutes: RESET_MINUTES, company: account.company.name }), isDemo: false });
    return { status: "sent" as const, token };
  });
}
