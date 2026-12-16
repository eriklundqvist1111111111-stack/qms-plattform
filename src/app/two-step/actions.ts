"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asUser } from "@/core/audit";
import { getSessionUser, type SessionUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { beginSetup, cancelSetup, checkCode, confirmSetup, forgetDevices, renewCodes, turnOff, twoStepAvailable } from "@/core/two-step";

export type TwoStepState = { error?: string; codes?: string[] };

/**
 * Den inloggade, om hen kan ha tvåstegsinloggning: inte i demon och inte via en läslänk. Sidan använder inte
 * `requireUser`, eftersom den skickar hit när tvåstegsinloggning krävs.
 */
async function me(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.isDemo || user.readLinkUntil !== null || !twoStepAvailable()) redirect("/two-step");
  return user;
}

export async function startTwoStep(): Promise<void> {
  const user = await me();
  await beginSetup(user.accountId);
  revalidatePath("/two-step");
}

export async function cancelTwoStep(): Promise<void> {
  const user = await me();
  await cancelSetup(user.accountId);
  revalidatePath("/two-step");
}

/** Bekräftar med en kod från appen. Reservkoderna visas bara i svaret. */
export async function confirmTwoStep(_prev: TwoStepState, form: FormData): Promise<TwoStepState> {
  const user = await me();
  const t = (await getT()).m.twoStep;
  const codes = await asUser(user, (db) => confirmSetup(db, user.accountId, String(form.get("code") ?? "")));
  if (!codes) return { error: t.errCode };
  revalidatePath("/two-step");
  return { codes };
}

/** Nya reservkoder, mot en kod från appen. */
export async function renewTwoStepCodes(_prev: TwoStepState, form: FormData): Promise<TwoStepState> {
  const user = await me();
  const t = (await getT()).m.twoStep;
  if ((await checkCode(user.accountId, String(form.get("code") ?? ""))) !== "app") return { error: t.errCode };
  const codes = await asUser(user, (db) => renewCodes(db, user.accountId));
  revalidatePath("/two-step");
  return { codes };
}

/** Stänger av, mot en kod från appen eller en reservkod. */
export async function turnOffTwoStep(_prev: TwoStepState, form: FormData): Promise<TwoStepState> {
  const user = await me();
  const t = (await getT()).m.twoStep;
  if (!(await checkCode(user.accountId, String(form.get("code") ?? "")))) return { error: t.errCode };
  await asUser(user, (db) => turnOff(db, user.accountId));
  revalidatePath("/two-step");
  return {};
}

export async function forgetTwoStepDevices(): Promise<void> {
  const user = await me();
  await forgetDevices(user.accountId);
  revalidatePath("/two-step");
}
