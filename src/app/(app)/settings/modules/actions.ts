"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { companyUnits } from "@/core/accounts";
import { actorOf, asUser, audited } from "@/core/audit";
import { requireUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { LEVELS, withLevel, type ModuleLevel } from "@/core/levels";
import { fmt, MESSAGES } from "@/core/i18n";
import { askForModule } from "@/core/module-requests";
import { availableModules, offeredModules, toggled } from "@/core/modules";
import { extendedIncluded, isIncluded } from "@/core/plan";
import { withUnit } from "@/core/scope";
import { HOOKS } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";
import { packOf } from "@/packs/registry";

/** Slår på eller av en modul för företaget. Det som modulen har sparat rörs inte. */
/**
 * Byter nivå på en modul: Enkel eller Utökad (src/core/levels.ts). Gäller hela företaget. Inget tas bort när
 * nivån byts: det som fylldes i med Utökad ligger kvar.
 */
export async function setModuleLevel(key: string, level: string): Promise<string | null> {
  const admin = await requireUser({ admin: true });
  const t = (await getT()).m.modules;
  const mod = availableModules(MODULES, admin).find((x) => x.key === String(key).slice(0, 40));
  if (!mod?.extended || !(LEVELS as readonly string[]).includes(level)) return t.errUnknown;
  // Nivån Utökad tilldelas för sig i avtalet (src/core/plan.ts). Tillbaka till Enkel går alltid.
  if (level === "extended" && !extendedIncluded(admin, mod.key)) return t.errNotIncluded;
  const next = withLevel(admin.levels, mod.key, level as ModuleLevel);
  await asUser(admin, (db) => db.company.update({ where: { id: admin.companyId }, data: { levels: next === null ? Prisma.DbNull : next } }));
  revalidatePath("/", "layout");
  return null;
}

/**
 * Den ansvariga frågar efter en modul, eller nivån Utökad, som inte ingår i avtalet (docs/kunder.md). Frågan
 * sparas till ägarsidan och går som e-post till ägaren. Svarar med texten som ska visas, och om det gick.
 */
export async function askModule(key: string, extended: boolean): Promise<{ text: string; ok: boolean }> {
  const admin = await requireUser({ admin: true });
  const { m } = await getT();
  const t = m.modules;
  if (admin.isDemo) return { text: t.askDemo, ok: false };
  const mod = offeredModules(MODULES, admin).find((x) => x.key === String(key).slice(0, 40));
  // Bara det som verkligen inte ingår går att fråga om.
  const open = mod && (extended === true ? !!mod.extended && isIncluded(admin, mod.key) && !extendedIncluded(admin, mod.key) : !isIncluded(admin, mod.key));
  if (!mod || !open) return { text: t.errUnknown, ok: false };
  // Mejlet till ägaren skrivs på svenska: det är ägarens språk, inte kundens.
  const sv = MESSAGES.sv.modules;
  const name = extended === true ? `${mod.name.sv} (${sv.levelExtended})` : mod.name.sv;
  const values = { company: admin.companyName, name, by: admin.name, email: admin.email };
  const res = await askForModule(
    { companyId: admin.companyId, companyName: admin.companyName, unitId: admin.unitId, moduleKey: mod.key, extended: extended === true, byName: admin.name, byEmail: admin.email },
    { subject: fmt(sv.askMailSubject, values), text: fmt(sv.askMailText, values) },
  );
  revalidatePath("/settings/modules");
  return { text: fmt(res === "again" ? t.askedBefore : t.asked, { name: mod.name[admin.lang] }), ok: true };
}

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
