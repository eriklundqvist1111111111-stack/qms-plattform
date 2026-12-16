"use server";

import { redirect } from "next/navigation";
import { userForLogin } from "@/core/accounts";
import { lastUnitChoice, startSession } from "@/core/auth";
import { prisma } from "@/core/db";
import { fmt, MESSAGES } from "@/core/i18n";
import { publicLang } from "@/core/i18n/server";
import { clearFailures, isLocked, recordFailure, WINDOW_MINUTES } from "@/core/login-limit";
import { hashPassword, verifyPassword } from "@/core/password";

/** En hash att jämföra med när e-posten inte finns, så att svaret tar lika lång tid. */
let dummyHash: Promise<string> | undefined;

export async function login(_prev: string | null, form: FormData): Promise<string | null> {
  const m = MESSAGES[await publicLang()].login;
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return m.missing;
  if (await isLocked(email)) return fmt(m.locked, { minutes: WINDOW_MINUTES });
  const account = await prisma.account.findUnique({ where: { email } });
  // Samma svar oavsett om e-posten finns, och lösenordet kontrolleras alltid lika länge.
  const hash = account?.passwordHash || (await (dummyHash ??= hashPassword("ingen-anvandare-finns")));
  const ok = await verifyPassword(hash, password);
  // Ingen aktiv roll kvar = som fel lösenord.
  const userId = account && ok ? await userForLogin(account.id, await lastUnitChoice()) : null;
  if (!account || !ok || !userId) {
    await recordFailure(email);
    return m.wrong;
  }
  await clearFailures(email);
  await startSession(userId);
  redirect("/overview");
}
