"use server";

import { revalidatePath } from "next/cache";
import { unitsFor } from "@/core/accounts";
import { audited } from "@/core/audit";
import { requireUser } from "@/core/auth";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { activeHooks } from "@/modules/hook-registry";

export type ShareState = { error?: string; lines?: string[] };

/**
 * Kopierar gemensamma underlag från den inloggades enhet till andra enheter (docs/grunden.md). Bara en
 * ansvarig, och bara till enheter där hen också är ansvarig. Vad som går att kopiera bestämmer modulerna
 * (kroken `share`). Inget skrivs över på den andra enheten.
 */
export async function copyShared(_prev: ShareState, form: FormData): Promise<ShareState> {
  const admin = await requireUser({ admin: true });
  const { m, lang } = await getT();
  const u = m.units;
  const wanted = new Set(form.getAll("what").map(String));
  const sources = activeHooks(admin).filter((a) => a.hooks.share && wanted.has(a.key));
  if (sources.length === 0) return { error: u.errShareWhat };
  // Målen: personens egna rader som ansvarig på andra enheter. Det webbläsaren skickar väljer bara bland dem.
  const chosen = new Set(form.getAll("to").map(String));
  const targets = (await unitsFor(admin.accountId)).filter((r) => r.role === "ADMIN" && r.unitId !== admin.unitId && chosen.has(r.unitId));
  if (targets.length === 0) return { error: u.errShareTo };
  const read = await withUnit(admin.unitId, () => Promise.all(sources.map(async (s) => ({ hooks: s.hooks, found: await s.hooks.share!.read(lang) }))));
  const lines: string[] = [];
  for (const t of targets) {
    for (const r of read) {
      if (!r.found) continue;
      const by = { id: t.userId, name: admin.name };
      const res = await withUnit(t.unitId, () => audited({ ...by, email: admin.email }, (db) => r.hooks.share!.write(db, r.found!.data, by, lang)));
      lines.push(fmt(u.shareLine, { unit: t.unitName, what: r.found.label, added: res.added, skipped: res.skipped }));
    }
  }
  revalidatePath("/", "layout");
  return { lines };
}
