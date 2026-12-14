/**
 * Skickar e-post via Resend (https://resend.com), utan extra paket (docs/paminnelser.md). Hämtat från
 * förskoleappen.
 * - Utan RESEND_API_KEY och EMAIL_FROM skickas inget: mejlet loggas som "inte skickat".
 * - Demoföretag skickar aldrig.
 * - Samma `key` skickas aldrig två gånger, även om körningen görs om.
 * Körs inuti `withUnit`, så att loggen hamnar på rätt enhet. Mejlets text sparas inte.
 */
import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";

export function emailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
}

/** Appens adress i mejlens länkar. Utan APP_URL blir mejlen utan länk. */
export function appUrl(): string {
  return (process.env.APP_URL ?? "").replace(/\/$/, "");
}

export type Outgoing = { key: string; to: string; subject: string; text: string; isDemo: boolean };
export type SendStatus = "SENT" | "SKIPPED" | "FAILED" | "DUPLICATE";

export async function sendEmail(m: Outgoing): Promise<SendStatus> {
  if (await prisma.emailLog.findFirst({ where: { key: m.key }, select: { id: true } })) return "DUPLICATE";
  const { status, error } = await deliver(m);
  try {
    await prisma.emailLog.create({ data: { key: m.key, to: m.to, subject: m.subject.slice(0, 300), status, error } });
  } catch (e) {
    // Samma mejl loggades samtidigt av ett annat anrop.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "DUPLICATE";
    throw e;
  }
  return status;
}

/** Skickar via Resend, om tjänsten är kopplad och det inte är demon. */
async function deliver(m: Outgoing): Promise<{ status: "SENT" | "SKIPPED" | "FAILED"; error: string | null }> {
  if (m.isDemo) return { status: "SKIPPED", error: "demo" };
  if (!emailConfigured()) return { status: "SKIPPED", error: "not-configured" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [m.to], subject: m.subject, text: m.text }),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? { status: "SENT", error: null } : { status: "FAILED", error: `${res.status} ${(await res.text()).slice(0, 300)}` };
  } catch (e) {
    return { status: "FAILED", error: e instanceof Error ? e.message.slice(0, 300) : "unknown" };
  }
}

/** De senaste mejlen på enheten, för den ansvariga. */
export async function recentEmails(take = 10) {
  return prisma.emailLog.findMany({ select: { id: true, to: true, subject: true, status: true, createdAt: true }, orderBy: { createdAt: "desc" }, take });
}
