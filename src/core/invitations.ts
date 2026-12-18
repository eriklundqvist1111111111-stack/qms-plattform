/**
 * Inbjudningar: en ny användare väljer sitt lösenord via en länk som gäller i sju dagar. Samma länk används
 * för ett nytt lösenord åt den som har glömt sitt (`reset`, docs/kunder.md).
 */
import type { Db } from "./audit";
import { standingOf } from "./company-status";
import { prisma } from "./db";
import { unscoped } from "./scope";
import { hashToken, newToken } from "./tokens";

export const INVITE_DAYS = 7;

/** Ny länk för användaren (en tidigare slutar gälla). Körs i en ändring (`audited`) för användarens enhet. */
/** `minutes`: hur länge länken gäller, när den ska gälla kortare än sju dagar (glömt lösenord via e-post). */
export async function createInvitation(db: Db, userId: string, now = new Date(), reset = false, minutes = INVITE_DAYS * 24 * 60): Promise<string> {
  const token = newToken();
  const data = { tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + minutes * 60_000) };
  await db.invitation.deleteMany({ where: { userId } });
  await db.invitation.create({ data: { userId, reset, ...data } });
  return token;
}

export async function findInvitation(token: string, now = new Date()) {
  if (!token || token.length > 100) return null;
  const inv = await unscoped(() =>
    prisma.invitation.findUnique({
      where: { tokenHash: hashToken(token) },
      include: {
        user: { select: { id: true, name: true, active: true, unitId: true, accountId: true, account: { select: { email: true, twoStepAt: true } } } },
        unit: { select: { name: true, company: { select: { language: true, theme: true, status: true, activeUntil: true, isDemo: true } } } },
      },
    }),
  );
  if (!inv || inv.expiresAt < now || !inv.user.active) return null;
  // I ett avslutat företag (docs/kunder.md) kommer ingen in, inte heller med en länk.
  if (standingOf(inv.unit.company, now) === "closed") return null;
  return inv;
}

/**
 * En länk för ett nytt lösenord åt någon på enheten som redan har ett (docs/kunder.md). Körs i en ändring för
 * enheten. Null om personen inte finns där, är avstängd eller är inne med en läslänk. Har personen inte valt
 * något lösenord än blir det en vanlig inbjudan.
 */
export async function createPasswordLink(db: Db, userId: string): Promise<{ token: string; name: string; email: string } | null> {
  const user = await db.user.findFirst({ where: { id: userId, active: true, readLink: null }, select: { id: true, name: true, account: { select: { email: true, passwordHash: true } } } });
  if (!user) return null;
  return { token: await createInvitation(db, user.id, new Date(), user.account.passwordHash !== ""), name: user.name, email: user.account.email };
}
