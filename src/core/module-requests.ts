/**
 * Frågor om fler moduler (docs/kunder.md): kundens ansvariga frågar efter en modul, eller nivån Utökad, som inte
 * ingår i avtalet. Frågan sparas så att ägaren ser den på ägarsidan, och går också som e-post till ägaren när
 * e-posten är uppsatt. En fråga per modul och kund: den ligger kvar tills ägaren har tagit hand om den.
 */
import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { sendEmail } from "./email";
import { getProvider } from "./provider";
import { withUnit } from "./scope";

export type Ask = { companyId: string; companyName: string; unitId: string; moduleKey: string; extended: boolean; byName: string; byEmail: string };

/**
 * Sparar frågan och mejlar ägaren. Svarar "again" om kunden redan har frågat om samma sak. `mail` är mejlet
 * till ägaren, färdigskrivet: det innehåller bara företagets namn, modulens namn och vem som frågade.
 */
export async function askForModule(ask: Ask, mail: { subject: string; text: string }): Promise<"asked" | "again"> {
  try {
    await prisma.moduleRequest.create({ data: { companyId: ask.companyId, moduleKey: ask.moduleKey, extended: ask.extended, byName: ask.byName.slice(0, 120), byEmail: ask.byEmail.slice(0, 200) } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "again";
    throw e;
  }
  const to = (await getProvider()).email;
  // Utan ägarens adress, eller utan uppsatt e-post, står frågan ändå på ägarsidan.
  if (to) await withUnit(ask.unitId, () => sendEmail({ key: `module-ask:${ask.companyId}:${ask.moduleKey}:${ask.extended ? "x" : "m"}:${Date.now()}`, to, subject: mail.subject, text: mail.text, isDemo: false }));
  return "asked";
}

/** Alla frågor, de nyaste först, med företagets namn. Till ägarsidan. */
export function listModuleRequests() {
  return prisma.moduleRequest.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { company: { select: { name: true } } } });
}

/** Ägaren har tagit hand om frågan. */
export async function removeModuleRequest(id: string): Promise<void> {
  await prisma.moduleRequest.deleteMany({ where: { id } });
}
