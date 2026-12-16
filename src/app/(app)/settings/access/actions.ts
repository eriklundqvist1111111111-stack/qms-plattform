"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { withLevel, type Level } from "@/core/access";
import { asUser } from "@/core/audit";
import { requireUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { availableModules } from "@/core/modules";
import type { Role } from "@/core/roles";
import { MODULES } from "@/modules/registry";

/**
 * Sätter nivån en roll har i en modul (docs/grunden.md, Behörighet per roll). Bara den ansvariga. Gäller hela
 * företaget. Svarar med en feltext, eller null när det gick bra.
 */
export async function setAccess(role: string, key: string, level: string): Promise<string | null> {
  const admin = await requireUser({ admin: true });
  const err = (await getT()).m.access.errUnknown;
  if (!availableModules(MODULES, admin).some((m) => m.key === key)) return err;
  const next = withLevel(admin.access, role as Role, key, level as Level);
  if (!next) return err;
  // Företaget är en gemensam tabell: det pekas ut med den inloggades eget företag.
  await asUser(admin, (db) => db.company.update({ where: { id: admin.companyId }, data: { access: Object.keys(next).length ? next : Prisma.DbNull } }));
  revalidatePath("/", "layout");
  return null;
}
