/**
 * Ägarsidans andra steg (docs/sakerhet.md): efter nyckeln en kod från en app i mobilen, som för vanliga
 * inloggningar (src/core/two-step.ts). Ägarsidan har ingen användare, så hemligheten ligger i en egen rad.
 * Frivilligt: tills det är påslaget räcker nyckeln, som förut.
 */
import "server-only";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { hashToken, newToken } from "./tokens";
import { cleanBackupCode, matchCode, newBackupCodes, newSecret } from "./totp";
import { open, seal, twoStepAvailable } from "./two-step";

const ID = "owner";
const PASS_COOKIE = "qms_owner_pass";
const HOURS = 12;

const hashCode = (code: string) => hashToken(`owner:${cleanBackupCode(code)}`);

/** Är andra steget påslaget för ägarsidan? */
export async function ownerTwoStepOn(): Promise<boolean> {
  const row = await prisma.ownerTwoStep.findUnique({ where: { id: ID }, select: { confirmedAt: true } });
  return !!row?.confirmedAt;
}

export async function ownerTwoStepSince(): Promise<Date | null> {
  return (await prisma.ownerTwoStep.findUnique({ where: { id: ID }, select: { confirmedAt: true } }))?.confirmedAt ?? null;
}

/** Börjar slå på: en ny hemlighet som gäller först när appen har gett rätt kod. */
export async function beginOwnerSetup(): Promise<void> {
  if (!twoStepAvailable() || (await ownerTwoStepOn())) return;
  const secret = seal(newSecret());
  await prisma.ownerTwoStep.upsert({ where: { id: ID }, create: { id: ID, secret }, update: { secret, lastCounter: 0, createdAt: new Date() } });
}

export async function pendingOwnerSecret(): Promise<string | null> {
  const row = await prisma.ownerTwoStep.findUnique({ where: { id: ID } });
  return row && !row.confirmedAt ? open(row.secret) : null;
}

export async function cancelOwnerSetup(): Promise<void> {
  await prisma.ownerTwoStep.deleteMany({ where: { id: ID, confirmedAt: null } });
}

async function freshCodes(): Promise<string[]> {
  const codes = newBackupCodes();
  await prisma.$transaction([prisma.ownerCode.deleteMany({}), prisma.ownerCode.createMany({ data: codes.map((c) => ({ codeHash: hashCode(c) })) })]);
  return codes;
}

/** Bekräftar med en kod från appen och slår på. Svarar med reservkoderna, eller null vid fel kod. */
export async function confirmOwnerSetup(code: string, now = Date.now()): Promise<string[] | null> {
  const row = await prisma.ownerTwoStep.findUnique({ where: { id: ID } });
  const secret = row && !row.confirmedAt ? open(row.secret) : null;
  const counter = secret ? matchCode(secret, code, now) : null;
  if (counter === null) return null;
  await prisma.ownerTwoStep.update({ where: { id: ID }, data: { confirmedAt: new Date(now), lastCounter: counter } });
  return freshCodes();
}

/** Kontrollerar en kod från appen (som bara går att använda en gång) eller en reservkod (som då är förbrukad). */
export async function checkOwnerCode(input: string, now = Date.now()): Promise<"app" | "backup" | null> {
  const row = await prisma.ownerTwoStep.findUnique({ where: { id: ID } });
  if (!row?.confirmedAt) return null;
  const secret = open(row.secret);
  const counter = secret ? matchCode(secret, input, now, row.lastCounter) : null;
  if (counter !== null) {
    const took = await prisma.ownerTwoStep.updateMany({ where: { id: ID, lastCounter: { lt: counter } }, data: { lastCounter: counter } });
    return took.count === 1 ? "app" : null;
  }
  const clean = cleanBackupCode(input);
  if (clean.length !== 10) return null;
  const used = await prisma.ownerCode.updateMany({ where: { codeHash: hashCode(clean), usedAt: null }, data: { usedAt: new Date(now) } });
  return used.count === 1 ? "backup" : null;
}

export async function renewOwnerCodes(): Promise<string[]> {
  return freshCodes();
}

export async function ownerCodesLeft(): Promise<number> {
  return prisma.ownerCode.count({ where: { usedAt: null } });
}

/** Stänger av: hemligheten, reservkoderna och alla öppna webbläsare tas bort. */
export async function turnOffOwnerTwoStep(): Promise<void> {
  await prisma.$transaction([prisma.ownerTwoStep.deleteMany({}), prisma.ownerCode.deleteMany({}), prisma.ownerPass.deleteMany({})]);
}

// Webbläsaren som har klarat båda stegen

export async function grantOwnerPass(): Promise<void> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + HOURS * 3_600_000);
  await prisma.ownerPass.create({ data: { id: hashToken(token), expiresAt } });
  await prisma.ownerPass.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  (await cookies()).set(PASS_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires: expiresAt });
}

export async function hasOwnerPass(): Promise<boolean> {
  const token = (await cookies()).get(PASS_COOKIE)?.value;
  if (!token) return false;
  const pass = await prisma.ownerPass.findUnique({ where: { id: hashToken(token) } });
  return !!pass && pass.expiresAt > new Date();
}

export async function dropOwnerPass(): Promise<void> {
  const store = await cookies();
  const token = store.get(PASS_COOKIE)?.value;
  if (token) await prisma.ownerPass.deleteMany({ where: { id: hashToken(token) } });
  store.delete(PASS_COOKIE);
}
