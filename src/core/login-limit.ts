/** Stoppar gissning av lösenord: efter 5 misslyckade försök på 15 minuter är e-posten låst en stund. */
import { prisma } from "./db";

export const MAX_FAILURES = 5;
export const WINDOW_MINUTES = 15;

export async function isLocked(email: string, now = new Date()): Promise<boolean> {
  const since = new Date(now.getTime() - WINDOW_MINUTES * 60_000);
  return (await prisma.loginFailure.count({ where: { email, createdAt: { gte: since } } })) >= MAX_FAILURES;
}

export async function recordFailure(email: string): Promise<void> {
  await prisma.loginFailure.create({ data: { email } });
  // Städar bort gamla försök då och då.
  if (Math.random() < 0.05) await prisma.loginFailure.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 86_400_000) } } });
}

export async function clearFailures(email: string): Promise<void> {
  await prisma.loginFailure.deleteMany({ where: { email } });
}
