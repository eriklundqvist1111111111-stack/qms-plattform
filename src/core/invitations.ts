/** Inbjudningar: en ny användare väljer sitt lösenord via en länk som gäller i sju dagar. */
import type { Db } from "./audit";
import { prisma } from "./db";
import { unscoped } from "./scope";
import { hashToken, newToken } from "./tokens";

export const INVITE_DAYS = 7;

/** Ny länk för användaren (en tidigare slutar gälla). Körs i en ändring (`audited`) för användarens enhet. */
export async function createInvitation(db: Db, userId: string, now = new Date()): Promise<string> {
  const token = newToken();
  const data = { tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + INVITE_DAYS * 86_400_000) };
  await db.invitation.deleteMany({ where: { userId } });
  await db.invitation.create({ data: { userId, ...data } });
  return token;
}

export async function findInvitation(token: string, now = new Date()) {
  if (!token || token.length > 100) return null;
  const inv = await unscoped(() =>
    prisma.invitation.findUnique({
      where: { tokenHash: hashToken(token) },
      include: {
        user: { select: { id: true, name: true, active: true, unitId: true, accountId: true, account: { select: { email: true } } } },
        unit: { select: { name: true, company: { select: { language: true, brandColor: true, navColor: true } } } },
      },
    }),
  );
  if (!inv || inv.expiresAt < now || !inv.user.active) return null;
  return inv;
}
