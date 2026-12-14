/**
 * Anmälningarna till demon i databasen. Tabellen hör inte till något företag, så den går inte genom
 * spärren och står inte i ändringsloggen. Bara ägarsidan (src/core/owner.ts) läser och ändrar den.
 */
import { prisma } from "./db";
import { DEMO_LINK_DAYS, MAX_REQUESTS_PER_HOUR, type DemoRequestInput } from "./demo-requests";
import { hashToken, newToken } from "./tokens";

/**
 * Sparar en anmälan. Med `limit` (startsidan) stoppas den om det har kommit orimligt många den senaste
 * timmen. Samma e-post två gånger samma dygn ger ingen ny rad.
 */
export async function addDemoRequest(data: DemoRequestInput, opts: { language: "SV" | "EN"; limit: boolean }, now = new Date()): Promise<"ok" | "busy"> {
  if (opts.limit) {
    const recent = await prisma.demoRequest.count({ where: { createdAt: { gte: new Date(now.getTime() - 3_600_000) } } });
    if (recent >= MAX_REQUESTS_PER_HOUR) return "busy";
  }
  const same = await prisma.demoRequest.findFirst({ where: { email: data.email, createdAt: { gte: new Date(now.getTime() - 86_400_000) } }, select: { id: true } });
  if (!same) await prisma.demoRequest.create({ data: { ...data, language: opts.language } });
  return "ok";
}

/** Ny personlig länk (en tidigare slutar gälla). Ger nyckeln, som bara visas en gång, eller null om anmälan är borta. */
export async function createDemoLink(id: string, now = new Date()): Promise<{ token: string; name: string; email: string; language: "SV" | "EN" } | null> {
  const token = newToken();
  const n = await prisma.demoRequest.updateMany({
    where: { id },
    data: { tokenHash: hashToken(token), linkCreatedAt: now, expiresAt: new Date(now.getTime() + DEMO_LINK_DAYS * 86_400_000), uses: 0, lastUsedAt: null },
  });
  if (n.count === 0) return null;
  const r = await prisma.demoRequest.findUniqueOrThrow({ where: { id }, select: { name: true, email: true, language: true } });
  return { token, ...r };
}

/** Gäller länken? I så fall räknas besöket. */
export async function openDemoLink(token: string, now = new Date()): Promise<boolean> {
  if (!token || token.length > 100) return false;
  const n = await prisma.demoRequest.updateMany({ where: { tokenHash: hashToken(token), expiresAt: { gt: now } }, data: { uses: { increment: 1 }, lastUsedAt: now } });
  return n.count === 1;
}

export async function listDemoRequests() {
  return prisma.demoRequest.findMany({
    select: { id: true, name: true, company: true, email: true, createdAt: true, tokenHash: true, expiresAt: true, uses: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

/** Tar bort anmälan och uppgifterna om personen. Länken slutar gälla. */
export async function deleteDemoRequest(id: string): Promise<void> {
  await prisma.demoRequest.deleteMany({ where: { id } });
}
