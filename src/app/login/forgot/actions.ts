"use server";

import { after } from "next/server";
import { recordThrown } from "@/core/alarms";
import { requestReset, resetAvailable } from "@/core/password-reset";

export type ForgotState = { done: boolean; off?: boolean };

/**
 * Glömt lösenord (docs/kunder.md). Svaret är alltid detsamma och kommer direkt: själva arbetet görs efter att
 * svaret har gått iväg, så att det varken syns på svaret eller på tiden om adressen finns.
 */
export async function forgot(_prev: ForgotState, form: FormData): Promise<ForgotState> {
  if (!resetAvailable()) return { done: false, off: true };
  const email = String(form.get("email") ?? "");
  after(async () => {
    try {
      await requestReset(email);
    } catch (e) {
      await recordThrown(e, "action", "/login/forgot");
    }
  });
  return { done: true };
}
