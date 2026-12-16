/**
 * Larmen (docs/sakerhet.md): fel som händer för en användare sparas, så att den som driver tjänsten ser dem
 * på ägarsidan utan att någon behöver höra av sig. Med ALERT_EMAIL och e-posten igång skickas också ett mejl
 * när ett nytt fel dyker upp. Att spara ett fel får aldrig själv ge ett fel.
 */
import "server-only";
import { prisma } from "./db";
import { appUrl, emailConfigured } from "./email";
import { cleanMessage, cleanPlace, cleanStack, fingerprintOf, isControlFlow, type AlarmKind } from "./alarm-rules";

/** Så många mejl om fel skickas som mest på ett dygn. */
const MAILS_PER_DAY = 10;
/** Åtgärdade fel sparas så här länge. */
const KEEP_DAYS = 90;
/** Så många olika fel från webbläsare tas emot per dygn: adressen dit är öppen. */
export const CLIENT_NEW_PER_DAY = 30;

export function alertEmail(): string | null {
  const to = process.env.ALERT_EMAIL?.trim();
  return to && to.includes("@") ? to : null;
}

export const alarmMailOn = () => alertEmail() !== null && emailConfigured();

/** Mejlet säger bara var och hur ofta. Felets text står på ägarsidan, inte i mejlet. */
async function mailOwner(event: { id: string; kind: string; place: string; count: number }): Promise<void> {
  const to = alertEmail();
  if (!to || !emailConfigured()) return;
  const since = new Date(Date.now() - 86_400_000);
  if ((await prisma.errorEvent.count({ where: { mailedAt: { gte: since } } })) >= MAILS_PER_DAY) return;
  // Bara ett anrop får skicka.
  const took = await prisma.errorEvent.updateMany({ where: { id: event.id, mailedAt: null }, data: { mailedAt: new Date() } });
  if (took.count !== 1) return;
  const link = appUrl() ? `\n\n${appUrl()}/owner` : "";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject: `Larm: ett fel i ${event.place}`, text: `Ett fel har hänt i appen.\n\nVar: ${event.place}\nSort: ${event.kind}\nAntal gånger: ${event.count}\n\nVad felet säger står på ägarsidan, under Larm.${link}` }),
    signal: AbortSignal.timeout(10_000),
  });
  // Gick mejlet inte iväg får nästa fel försöka igen.
  if (!res.ok) await prisma.errorEvent.updateMany({ where: { id: event.id }, data: { mailedAt: null } });
}

export type AlarmInput = { kind: AlarmKind; place: string; message: string; stack?: string };


/** Sparar ett fel, eller räknar upp det om det redan finns. Svarar med radens id, eller null om det inte gick. */
export async function recordError(input: AlarmInput): Promise<string | null> {
  try {
    const place = cleanPlace(input.place, input.kind === "client");
    const message = cleanMessage(input.message);
    const fingerprint = fingerprintOf(input.kind, place, message);
    const now = new Date();
    if (input.kind === "client") {
      const known = await prisma.errorEvent.findUnique({ where: { fingerprint }, select: { id: true } });
      if (!known && (await prisma.errorEvent.count({ where: { kind: "client", firstAt: { gte: new Date(now.getTime() - 86_400_000) } } })) >= CLIENT_NEW_PER_DAY) return null;
    }
    const before = await prisma.errorEvent.findUnique({ where: { fingerprint }, select: { resolvedAt: true } });
    const event = await prisma.errorEvent.upsert({
      where: { fingerprint },
      create: { fingerprint, kind: input.kind, place, message, stack: cleanStack(input.stack) },
      // Ett åtgärdat fel som händer igen öppnas på nytt, och får larma igen.
      update: { count: { increment: 1 }, lastAt: now, resolvedAt: null, ...(before?.resolvedAt ? { mailedAt: null } : {}) },
    });
    if (Math.random() < 0.02) await prisma.errorEvent.deleteMany({ where: { resolvedAt: { lt: new Date(now.getTime() - KEEP_DAYS * 86_400_000) } } });
    if (!event.mailedAt) await mailOwner(event).catch(() => null);
    return event.id;
  } catch (e) {
    console.error("Larmet kunde inte sparas:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Ett fel som ramverket har fångat (src/instrumentation.ts), eller som en körning kastade. */
export async function recordThrown(err: unknown, kind: AlarmKind, place: string): Promise<void> {
  if (isControlFlow(err)) return;
  await recordError({ kind, place, message: err instanceof Error ? `${err.name}: ${err.message}` : String(err), stack: err instanceof Error ? err.stack : undefined });
}

export async function openErrors(take = 50) {
  return prisma.errorEvent.findMany({ where: { resolvedAt: null }, orderBy: { lastAt: "desc" }, take });
}

export async function resolveError(id: string): Promise<void> {
  await prisma.errorEvent.updateMany({ where: { id, resolvedAt: null }, data: { resolvedAt: new Date() } });
}

export async function resolveAllErrors(): Promise<void> {
  await prisma.errorEvent.updateMany({ where: { resolvedAt: null }, data: { resolvedAt: new Date() } });
}

// Schemalagda körningar

export async function jobOk(name: string): Promise<void> {
  const now = new Date();
  await prisma.jobRun.upsert({ where: { name }, create: { name, lastOkAt: now }, update: { lastOkAt: now } }).catch(() => null);
}

export async function jobFailed(name: string, err: unknown): Promise<void> {
  const now = new Date();
  const lastError = cleanMessage(err instanceof Error ? err.message : String(err));
  await prisma.jobRun.upsert({ where: { name }, create: { name, lastFailAt: now, lastError }, update: { lastFailAt: now, lastError } }).catch(() => null);
  await recordThrown(err, "job", name);
}

export async function jobRun(name: string) {
  return prisma.jobRun.findUnique({ where: { name } });
}

/** Namnet på morgonkörningen (vercel.json). */
export const DAILY_JOB = "daily-reminders";
