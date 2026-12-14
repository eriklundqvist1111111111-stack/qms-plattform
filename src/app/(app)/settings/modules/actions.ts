"use server";

import { revalidatePath } from "next/cache";
import { asUser } from "@/core/audit";
import { requireUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { toggled } from "@/core/modules";
import { MODULES } from "@/modules/registry";

/** Slår på eller av en modul för företaget. Det som modulen har sparat rörs inte. */
export async function setModule(key: string, on: boolean): Promise<string | null> {
  const admin = await requireUser({ admin: true });
  const next = toggled(MODULES, admin, String(key).slice(0, 40), on);
  if (!next) return (await getT()).m.modules.errUnknown;
  // Företaget är en gemensam tabell: det pekas ut med den inloggades eget företag.
  await asUser(admin, (db) => db.company.update({ where: { id: admin.companyId }, data: { modules: next } }));
  revalidatePath("/", "layout");
  return null;
}
