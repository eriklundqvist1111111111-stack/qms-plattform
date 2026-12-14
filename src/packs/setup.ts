/**
 * Lägger upp ett nytt företag med sitt branschpaket (docs/moduler.md): företaget, första enheten, paketets
 * moduler med sitt innehåll, och den ansvariga med en länk där hen väljer sitt lösenord. Används av
 * ägarsidan och av scripts/create-company.ts, och får därför inte importera något som bara går att köra
 * i appen.
 */
import type { Language } from "@prisma/client";
import { addPerson, createCompany } from "@/core/accounts";
import { audited, type Actor, type Db } from "@/core/audit";
import { prisma } from "@/core/db";
import { langOf, type Lang } from "@/core/i18n";
import { createInvitation } from "@/core/invitations";
import { unscoped, withUnit } from "@/core/scope";
import type { ThemeColors } from "@/core/theme";
import { ON_ENABLE } from "@/modules/enable";
import { packOf } from "./registry";
import type { AppPack } from "./types";

/** Det som skriptet och ägarsidan gör står i ändringsloggen som "Uppsättning". */
export const SETUP_ACTOR: Actor = { id: null, name: "Uppsättning", email: null };

/** Paketets moduler lägger in det de börjar med. Körs i en ändring för enheten. */
export async function enablePackModules(db: Db, pack: AppPack, lang: Lang): Promise<void> {
  const content = pack.content as Record<string, unknown>;
  for (const key of pack.modules) await ON_ENABLE[key]?.(db, lang, content[key]);
}

export type NewCompany = { company: string; unit?: string; name: string; email: string; language?: Language; pack?: string; theme?: ThemeColors | null };
export type NewCompanyResult = { ok: true; companyId: string; unitId: string; token: string; pack: AppPack } | { ok: false; error: "email-used" };

export async function setUpCompany(input: NewCompany, actor: Actor = SETUP_ACTOR): Promise<NewCompanyResult> {
  const email = input.email.trim().toLowerCase();
  // E-postadressen kontrolleras först, så att inget halvfärdigt företag blir kvar.
  if (await unscoped(() => prisma.account.findUnique({ where: { email }, select: { id: true } }))) return { ok: false, error: "email-used" };
  const pack = packOf(input.pack);
  const language = input.language ?? "SV";
  const { company, unit } = await createCompany(actor, input.company, input.unit?.trim() || input.company, { language, modules: pack.modules, pack: pack.key, theme: input.theme });
  const added = await addPerson(actor, unit.id, { name: input.name, email, role: "ADMIN" });
  if (!added.ok) return { ok: false, error: "email-used" };
  const token = await withUnit(unit.id, () =>
    audited(actor, async (db) => {
      await enablePackModules(db, pack, langOf(language));
      return createInvitation(db, added.userId);
    }),
  );
  return { ok: true, companyId: company.id, unitId: unit.id, token, pack };
}
