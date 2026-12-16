"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { switchTo } from "@/core/accounts";
import { moveSession, requireUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";

/**
 * Byter enhet (docs/grunden.md): sessionen pekar om till personens rad på den andra enheten. Raden måste
 * vara personens egen och aktiv. Den som är inne med en läslänk kan inte byta.
 */
export async function switchUnit(userId: string): Promise<string | null> {
  const user = await requireUser();
  const target = user.readLinkUntil === null ? await switchTo(user.accountId, String(userId).slice(0, 40)) : null;
  if (!target) return (await getT()).m.units.errSwitch;
  await moveSession(target);
  revalidatePath("/", "layout");
  redirect("/overview");
}
