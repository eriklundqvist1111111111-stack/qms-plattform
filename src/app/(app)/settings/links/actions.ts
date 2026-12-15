"use server";

import { revalidatePath } from "next/cache";
import { asUser } from "@/core/audit";
import { requireUser } from "@/core/auth";
import { baseUrl } from "@/core/base-url";
import { prisma } from "@/core/db";
import { formObject } from "@/core/form";
import { dayKey } from "@/core/format";
import { getT } from "@/core/i18n/server";
import { createReadLink, readLinkSchema, revokeReadLink } from "@/core/read-links";

export type LinkState = { error?: string; link?: string; name?: string; until?: string };

/**
 * Skapar en läslänk. Länken visas för den ansvariga, som skickar den vidare: i appen sparas bara en hash.
 * Går inte i demon: en läslänk dit vore en väg in utan den personliga demolänken (docs/demo.md).
 */
export async function createLink(_prev: LinkState, form: FormData): Promise<LinkState> {
  const admin = await requireUser({ admin: true });
  const m = (await getT()).m.readLinks;
  if (admin.isDemo) return { error: m.errDemo };
  const parsed = readLinkSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message === "errDays" ? m.errDays : m.errName };
  const made = await asUser(admin, (db) => createReadLink(db, admin, parsed.data));
  if (made === "full") return { error: m.errFull };
  revalidatePath("/settings", "layout");
  return { link: `${await baseUrl()}/l/${made.token}`, name: parsed.data.name, until: dayKey(made.expiresAt) };
}

/** Återkallar en länk, och avslutar inloggningar som pågår med den. */
export async function revokeLink(id: string): Promise<void> {
  const admin = await requireUser({ admin: true });
  const userId = await asUser(admin, (db) => revokeReadLink(db, String(id).slice(0, 40)));
  // Sessionerna är en gemensam tabell: ta bara bort dem när länken fanns på enheten.
  if (userId) await prisma.session.deleteMany({ where: { userId } });
  revalidatePath("/settings", "layout");
}
