/**
 * Tvåstegsinloggning (docs/sakerhet.md): efter lösenordet en kod från en app i mobilen. Frivilligt för var
 * och en, och företaget kan kräva det av sina ansvariga. Hemligheten bakom koderna sparas krypterad med
 * nyckeln i miljövariabeln TWO_STEP_KEY. Utan nyckel går tvåstegsinloggning inte att slå på.
 */
import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { Db } from "./audit";
import { prisma } from "./db";
import { hashToken, newToken } from "./tokens";
import { cleanBackupCode, matchCode, newBackupCodes, newSecret } from "./totp";

const STEP_COOKIE = "qms_step";
const DEVICE_COOKIE = "qms_device";
/** Så länge har man på sig att skriva koden efter lösenordet. */
const STEP_MINUTES = 10;
/** Så länge slipper en webbläsare frågan om kod, om personen väljer det. */
export const TRUST_DAYS = 30;

function key(): Buffer | null {
  const raw = process.env.TWO_STEP_KEY?.trim();
  return raw && raw.length >= 32 ? createHash("sha256").update(`qms-two-step:${raw}`).digest() : null;
}

/** Finns nyckeln som hemligheterna krypteras med? */
export const twoStepAvailable = () => key() !== null;

export function seal(text: string): string {
  const k = key();
  if (!k) throw new Error("TWO_STEP_KEY saknas.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}

export function open(sealed: string): string | null {
  const k = key();
  const [iv, tag, body] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
  if (!k || !iv || !tag || !body) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", k, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

const hashCode = (accountId: string, code: string) => hashToken(`${accountId}:${cleanBackupCode(code)}`);

/** Börjar slå på: en ny hemlighet som gäller först när personen har visat att appen ger rätt kod. */
export async function beginSetup(accountId: string): Promise<void> {
  const account = await prisma.account.findUnique({ where: { id: accountId }, select: { twoStepAt: true } });
  if (!account || account.twoStepAt) return;
  const secret = seal(newSecret());
  await prisma.twoStepSecret.upsert({ where: { accountId }, create: { accountId, secret }, update: { secret, lastCounter: 0, createdAt: new Date() } });
}

/** Hemligheten som väntar på att bekräftas, till QR-koden. Null när inget är påbörjat eller redan påslaget. */
export async function pendingSecret(accountId: string): Promise<string | null> {
  const row = await prisma.twoStepSecret.findUnique({ where: { accountId }, include: { account: { select: { twoStepAt: true } } } });
  return row && !row.account.twoStepAt ? open(row.secret) : null;
}

export async function cancelSetup(accountId: string): Promise<void> {
  await prisma.twoStepSecret.deleteMany({ where: { accountId, account: { twoStepAt: null } } });
}

async function freshCodes(db: Db, accountId: string): Promise<string[]> {
  const codes = newBackupCodes();
  await db.twoStepCode.deleteMany({ where: { accountId } });
  await db.twoStepCode.createMany({ data: codes.map((c) => ({ accountId, codeHash: hashCode(accountId, c) })) });
  return codes;
}

/** Bekräftar med en kod från appen och slår på. Svarar med reservkoderna, som bara visas nu, eller null vid fel kod. */
export async function confirmSetup(db: Db, accountId: string, code: string, now = Date.now()): Promise<string[] | null> {
  const row = await db.twoStepSecret.findUnique({ where: { accountId }, include: { account: { select: { twoStepAt: true } } } });
  const secret = row && !row.account.twoStepAt ? open(row.secret) : null;
  const counter = secret ? matchCode(secret, code, now) : null;
  if (counter === null) return null;
  await db.twoStepSecret.update({ where: { accountId }, data: { lastCounter: counter } });
  await db.account.update({ where: { id: accountId }, data: { twoStepAt: new Date(now) } });
  return freshCodes(db, accountId);
}

/**
 * Kontrollerar en kod vid inloggning: från appen, eller en reservkod (som då är förbrukad). En kod från
 * appen går bara att använda en gång.
 */
export async function checkCode(accountId: string, input: string, now = Date.now()): Promise<"app" | "backup" | null> {
  const row = await prisma.twoStepSecret.findUnique({ where: { accountId }, include: { account: { select: { twoStepAt: true } } } });
  if (!row || !row.account.twoStepAt) return null;
  const secret = open(row.secret);
  const counter = secret ? matchCode(secret, input, now, row.lastCounter) : null;
  if (counter !== null) {
    // Bara den som hinner först får använda koden.
    const took = await prisma.twoStepSecret.updateMany({ where: { accountId, lastCounter: { lt: counter } }, data: { lastCounter: counter } });
    return took.count === 1 ? "app" : null;
  }
  const clean = cleanBackupCode(input);
  if (clean.length !== 10) return null;
  const used = await prisma.twoStepCode.updateMany({ where: { accountId, codeHash: hashCode(accountId, clean), usedAt: null }, data: { usedAt: new Date(now) } });
  return used.count === 1 ? "backup" : null;
}

/** Nya reservkoder: de gamla slutar gälla. */
export async function renewCodes(db: Db, accountId: string): Promise<string[]> {
  return freshCodes(db, accountId);
}

/** Hur många reservkoder som finns kvar. */
export async function codesLeft(accountId: string): Promise<number> {
  return prisma.twoStepCode.count({ where: { accountId, usedAt: null } });
}

/** Stänger av: hemligheten, reservkoderna och de betrodda webbläsarna tas bort. */
export async function turnOff(db: Db, accountId: string): Promise<void> {
  await db.twoStepSecret.deleteMany({ where: { accountId } });
  await db.twoStepCode.deleteMany({ where: { accountId } });
  await db.trustedDevice.deleteMany({ where: { accountId } });
  await db.loginStep.deleteMany({ where: { accountId } });
  await db.account.updateMany({ where: { id: accountId, twoStepAt: { not: null } }, data: { twoStepAt: null } });
}

// Mellan lösenordet och koden.

const cookieBase = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };

/** Lösenordet var rätt: kom ihåg vem det gäller medan koden skrivs. */
export async function startLoginStep(accountId: string): Promise<void> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + STEP_MINUTES * 60_000);
  await prisma.loginStep.create({ data: { id: hashToken(token), accountId, expiresAt } });
  // Städar bort gamla då och då.
  if (Math.random() < 0.1) await prisma.loginStep.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  (await cookies()).set(STEP_COOKIE, token, { ...cookieBase, expires: expiresAt });
}

/** Den som har skrivit rätt lösenord och ska skriva koden, eller null. */
export async function pendingLogin(): Promise<{ accountId: string; email: string } | null> {
  const token = (await cookies()).get(STEP_COOKIE)?.value;
  if (!token) return null;
  const step = await prisma.loginStep.findUnique({ where: { id: hashToken(token) }, include: { account: { select: { email: true, twoStepAt: true } } } });
  return step && step.expiresAt > new Date() && step.account.twoStepAt ? { accountId: step.accountId, email: step.account.email } : null;
}

export async function endLoginStep(): Promise<void> {
  const store = await cookies();
  const token = store.get(STEP_COOKIE)?.value;
  if (token) await prisma.loginStep.deleteMany({ where: { id: hashToken(token) } });
  store.delete(STEP_COOKIE);
}

/** Den här webbläsaren slipper frågan om kod i 30 dagar. */
export async function trustDevice(accountId: string): Promise<void> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + TRUST_DAYS * 86_400_000);
  await prisma.trustedDevice.create({ data: { id: hashToken(token), accountId, expiresAt } });
  await prisma.trustedDevice.deleteMany({ where: { accountId, expiresAt: { lt: new Date() } } });
  (await cookies()).set(DEVICE_COOKIE, token, { ...cookieBase, expires: expiresAt });
}

export async function isTrustedDevice(accountId: string): Promise<boolean> {
  const token = (await cookies()).get(DEVICE_COOKIE)?.value;
  if (!token) return false;
  const device = await prisma.trustedDevice.findUnique({ where: { id: hashToken(token) } });
  return !!device && device.accountId === accountId && device.expiresAt > new Date();
}

/** Glömmer alla webbläsare som slipper frågan om kod. */
export async function forgetDevices(accountId: string): Promise<number> {
  return (await prisma.trustedDevice.deleteMany({ where: { accountId } })).count;
}
