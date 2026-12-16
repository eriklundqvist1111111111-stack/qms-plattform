"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { addUnit } from "@/core/accounts";
import { actorOf } from "@/core/audit";
import { requireUser } from "@/core/auth";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { packOf } from "@/packs/registry";
import { enablePackModules } from "@/packs/setup";

export type UnitState = { error?: string; added?: string; userId?: string };

const Name = z.string().trim().min(2).max(100);

/**
 * Lägger till en enhet i företaget. Bara en ansvarig. Hen blir ansvarig på den nya enheten, och företagets
 * paket lägger in det modulerna börjar med där (t.ex. dokumentens områden).
 */
export async function createUnit(_prev: UnitState, form: FormData): Promise<UnitState> {
  const admin = await requireUser({ admin: true });
  const { m } = await getT();
  const u = m.units;
  if (admin.isDemo) return { error: u.errDemo };
  const name = Name.safeParse(form.get("name"));
  if (!name.success) return { error: u.errName };
  const added = await addUnit(actorOf(admin), admin.companyId, name.data, { accountId: admin.accountId, name: admin.name }, (db) => enablePackModules(db, packOf(admin.pack), admin.lang));
  if (!added.ok) return { error: added.error === "name-used" ? u.errNameUsed : u.errTooMany };
  revalidatePath("/", "layout");
  return { added: fmt(u.added, { name: name.data }), userId: added.userId };
}
