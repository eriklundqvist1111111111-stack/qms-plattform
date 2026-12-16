/**
 * Ägarsidan (/owner): det som bara den som driver tjänsten får se, t.ex. anmälningarna till demon.
 * Den öppnas med en nyckel som ligger i miljövariabeln OWNER_KEY (minst 16 tecken). Utan nyckel finns
 * sidan inte. Kakan innehåller bara en hash av nyckeln, så att byta nyckel låser sidan för alla.
 */
import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { clearFailures, isLocked, recordFailure } from "./login-limit";
import { checkOwnerCode, dropOwnerPass, grantOwnerPass, hasOwnerPass, ownerTwoStepOn } from "./owner-two-step";

const COOKIE = "qms_owner";
const HOURS = 12;
/** Felaktiga nycklar räknas som misslyckade inloggningar på den här "adressen". */
const LIMIT_KEY = "owner-key";

export function ownerKey(): string | null {
  const key = process.env.OWNER_KEY?.trim();
  return key && key.length >= 16 ? key : null;
}

const mark = (key: string) => createHash("sha256").update(`qms-owner:${key}`).digest("hex");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Har webbläsaren öppnat med nyckeln? Det är första steget: med andra steget påslaget krävs koden också. */
async function hasKey(): Promise<boolean> {
  const key = ownerKey();
  if (!key) return false;
  const cookie = (await cookies()).get(COOKIE)?.value;
  return !!cookie && same(cookie, mark(key));
}

/**
 * Var webbläsaren står: stängd, nyckeln är rätt men koden återstår (andra steget, docs/sakerhet.md), eller öppen.
 */
export async function ownerStage(): Promise<"closed" | "code" | "open"> {
  if (!(await hasKey())) return "closed";
  if (!(await ownerTwoStepOn())) return "open";
  return (await hasOwnerPass()) ? "open" : "code";
}

export async function isOwner(): Promise<boolean> {
  return (await ownerStage()) === "open";
}

/** Andra steget: koden från appen eller en reservkod. Fel kod räknas som en felaktig nyckel. */
export async function ownerCodeLogin(input: string): Promise<"ok" | "wrong" | "locked" | "closed"> {
  if ((await ownerStage()) !== "code") return "closed";
  if (await isLocked(LIMIT_KEY)) return "locked";
  if (!(await checkOwnerCode(input))) {
    await recordFailure(LIMIT_KEY);
    return "wrong";
  }
  await clearFailures(LIMIT_KEY);
  await grantOwnerPass();
  return "ok";
}

/** Varje åtgärd på ägarsidan börjar här. Den som inte har öppnat sidan med nyckeln får "finns inte". */
export async function requireOwner(): Promise<void> {
  if (!(await isOwner())) notFound();
}

export async function ownerLogin(input: string): Promise<"ok" | "wrong" | "locked" | "off"> {
  const key = ownerKey();
  if (!key) return "off";
  if (await isLocked(LIMIT_KEY)) return "locked";
  if (!same(mark(input.trim()), mark(key))) {
    await recordFailure(LIMIT_KEY);
    return "wrong";
  }
  await clearFailures(LIMIT_KEY);
  (await cookies()).set(COOKIE, mark(key), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: HOURS * 3600 });
  return "ok";
}

export async function ownerLogout(): Promise<void> {
  await dropOwnerPass();
  (await cookies()).delete(COOKIE);
}
