"use server";

import { revalidatePath } from "next/cache";
import { companyUnits } from "@/core/accounts";
import { actorOf, asUser, audited } from "@/core/audit";
import { requireUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { toggled } from "@/core/modules";
import { withUnit } from "@/core/scope";
import { HOOKS } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";
import { packOf } from "@/packs/registry";

/** Slår på eller av en modul för företaget. Det som modulen har sparat rörs inte. */
export async function setModule(key: string, on: boolean): Promise<string | null> {
  const admin = await requireUser({ admin: true });
  const next = toggled(MODULES, admin, String(key).slice(0, 40), on);
  if (!next) return (await getT()).m.modules.errUnknown;
  // Företaget är en gemensam tabell: det pekas ut med den inloggades eget företag.
  await asUser(admin, async (db) => {
    await db.company.update({ where: { id: admin.companyId }, data: { modules: next } });
    // En modul som slås på får lägga in det den behöver för att börja, i samma ändring: sin del av
    // företagets paket, om paketet har någon.
    if (on) await HOOKS[key]?.onEnable?.(db, admin.lang, (packOf(admin.pack).content as Record<string, unknown>)[key]);
  });
  // Företagets andra enheter får samma början (onEnable lägger bara in det som saknas).
  if (on && HOOKS[key]?.onEnable) {
    for (const unit of await companyUnits(admin.companyId)) {
      if (unit.id === admin.unitId) continue;
      await withUnit(unit.id, () => audited(actorOf(admin), (db) => HOOKS[key]!.onEnable!(db, admin.lang, (packOf(admin.pack).content as Record<string, unknown>)[key])));
    }
  }
  revalidatePath("/", "layout");
  return null;
}
