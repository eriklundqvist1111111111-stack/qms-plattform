/**
 * Företag, enheter och personer (docs/grunden.md). En person har en inloggning (Account) och en User-rad
 * med sin roll på varje enhet hen arbetar på. Alla enheter en person har hör till samma företag.
 */
import type { Language, UserRole } from "@prisma/client";
import { audited, type Actor } from "./audit";
import { prisma } from "./db";
import { ScopeError, unscoped, withUnit } from "./scope";
import type { ThemeColors } from "./theme";

/** Nytt företag med en första enhet. */
export async function createCompany(actor: Actor, name: string, unitName = name, opts: { isDemo?: boolean; language?: Language; modules?: string[]; theme?: ThemeColors | null } = {}) {
  return audited(actor, async (db) => {
    const data = { name, isDemo: opts.isDemo ?? false, language: opts.language ?? ("SV" as const), modules: opts.modules ?? [], brandColor: opts.theme?.brand ?? null, navColor: opts.theme?.nav ?? null };
    const company = await db.company.create({ data });
    const unit = await db.unit.create({ data: { name: unitName, companyId: company.id } });
    return { company, unit };
  });
}

export type AddPersonResult =
  | { ok: true; userId: string; needsPassword: boolean }
  | { ok: false; error: "email-used" | "already-here" };

/**
 * Lägger till en person på enheten. Finns e-posten redan i samma företag får personen en roll här också
 * och loggar in som vanligt. Annars skapas en ny inloggning utan lösenord (personen väljer det via en
 * inbjudan).
 */
export async function addPerson(actor: Actor, unitId: string, input: { name: string; email: string; role: UserRole }): Promise<AddPersonResult> {
  const email = input.email.trim().toLowerCase();
  const unit = await prisma.unit.findUnique({ where: { id: unitId }, select: { companyId: true } });
  if (!unit) throw new ScopeError("Enheten finns inte.");
  return withUnit(unitId, () =>
    audited(actor, async (db): Promise<AddPersonResult> => {
      const existing = await db.account.findUnique({ where: { email } });
      if (existing && existing.companyId !== unit.companyId) return { ok: false, error: "email-used" };
      if (existing) {
        const here = await db.user.findFirst({ where: { accountId: existing.id }, select: { id: true } });
        if (here) return { ok: false, error: "already-here" };
        const user = await db.user.create({ data: { accountId: existing.id, name: input.name, role: input.role } });
        return { ok: true, userId: user.id, needsPassword: existing.passwordHash === "" };
      }
      const account = await db.account.create({ data: { companyId: unit.companyId, email, passwordHash: "" } });
      const user = await db.user.create({ data: { accountId: account.id, name: input.name, role: input.role } });
      return { ok: true, userId: user.id, needsPassword: true };
    }),
  );
}

/** Enheterna personen kan öppna, med sin roll på varje. */
export async function unitsFor(accountId: string) {
  const rows = await unscoped(() =>
    prisma.user.findMany({
      where: { accountId, active: true },
      select: { id: true, role: true, unit: { select: { id: true, name: true } } },
      orderBy: [{ unit: { name: "asc" } }, { createdAt: "asc" }],
    }),
  );
  return rows.map((r) => ({ userId: r.id, role: r.role, unitId: r.unit.id, unitName: r.unit.name }));
}

/** Raden (enheten) som öppnas vid inloggningen. Null om personen inte har någon aktiv roll kvar. */
export async function userForLogin(accountId: string): Promise<string | null> {
  return (await unitsFor(accountId))[0]?.userId ?? null;
}
