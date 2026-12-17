/**
 * Underskrift med lösenord (docs/dokument.md): den som skriver under något i appen skriver sitt lösenord igen,
 * så att det verkligen är personen själv. Fel lösenord räknas som ett misslyckat inloggningsförsök, med samma
 * spärr (src/core/login-limit.ts). I demon vet ingen lösenordet: där räcker det att skriva något.
 */
import "server-only";
import { prisma } from "./db";
import { isLocked, recordFailure } from "./login-limit";
import { verifyPassword } from "./password";

export async function checkSignature(user: { accountId: string; email: string; isDemo: boolean }, password: string): Promise<"ok" | "wrong" | "locked"> {
  if (user.isDemo) return password ? "ok" : "wrong";
  if (await isLocked(user.email)) return "locked";
  const account = await prisma.account.findUnique({ where: { id: user.accountId }, select: { passwordHash: true } });
  if (!password || !account?.passwordHash || !(await verifyPassword(account.passwordHash, password))) {
    await recordFailure(user.email);
    return "wrong";
  }
  return "ok";
}
