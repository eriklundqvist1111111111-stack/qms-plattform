"use server";

import { redirect } from "next/navigation";
import { userForLogin } from "@/core/accounts";
import { lastUnitChoice, startSession } from "@/core/auth";
import { standingOf } from "@/core/company-status";
import { prisma } from "@/core/db";
import { fmt, MESSAGES } from "@/core/i18n";
import { publicLang } from "@/core/i18n/server";
import { clearFailures, isLocked, recordFailure, WINDOW_MINUTES } from "@/core/login-limit";
import { hashPassword, verifyPassword } from "@/core/password";
import { checkCode, endLoginStep, isTrustedDevice, pendingLogin, startLoginStep, trustDevice } from "@/core/two-step";

/** En hash att jämföra med när e-posten inte finns, så att svaret tar lika lång tid. */
let dummyHash: Promise<string> | undefined;

async function isClosed(companyId: string): Promise<boolean> {
  const company = await prisma.company.findUnique({ where: { id: companyId }, select: { status: true, activeUntil: true, isDemo: true } });
  return !company || standingOf(company, new Date()) === "closed";
}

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
  // Ett avslutat företag (docs/kunder.md): rätt lösenord, men ingen kommer in.
  if (await isClosed(account.companyId)) return m.closed;
  // Tvåstegsinloggning: lösenordet räcker inte, om inte den här webbläsaren är betrodd.
  if (account.twoStepAt && !(await isTrustedDevice(account.id))) {
    await startLoginStep(account.id);
    redirect("/login/code");
  }
  await clearFailures(email);
  await startSession(userId);
  redirect("/overview");
}

/** Andra steget: koden från appen, eller en reservkod. Fel kod räknas som ett misslyckat försök. */
export async function loginCode(_prev: string | null, form: FormData): Promise<string | null> {
  const m = MESSAGES[await publicLang()].login;
  const pending = await pendingLogin();
  if (!pending) redirect("/login");
  if (await isLocked(pending.email)) return fmt(m.locked, { minutes: WINDOW_MINUTES });
  const how = await checkCode(pending.accountId, String(form.get("code") ?? ""));
  const userId = how ? await userForLogin(pending.accountId, await lastUnitChoice()) : null;
  if (!how || !userId) {
    await recordFailure(pending.email);
    return m.codeWrong;
  }
  await clearFailures(pending.email);
  await endLoginStep();
  if (form.get("trust") === "on") await trustDevice(pending.accountId);
  await startSession(userId);
  redirect(how === "backup" ? "/two-step?used=1" : "/overview");
}

export async function cancelLoginCode(): Promise<void> {
  await endLoginStep();
  redirect("/login");
}
