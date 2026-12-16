/**
 * Företag, enheter och personer (docs/grunden.md). En person har en inloggning (Account) och en User-rad
 * med sin roll på varje enhet hen arbetar på. Alla enheter en person har hör till samma företag.
 */
import type { Language, UserRole } from "@prisma/client";
import { audited, type Actor, type Db } from "./audit";
import { prisma } from "./db";
import { ScopeError, unscoped, withUnit } from "./scope";
import type { ThemeColors } from "./theme";

/** Nytt företag med en första enhet. */
export async function createCompany(actor: Actor, name: string, unitName = name, opts: { isDemo?: boolean; language?: Language; modules?: string[]; pack?: string; theme?: ThemeColors | null } = {}) {
  return audited(actor, async (db) => {
    const data = { name, isDemo: opts.isDemo ?? false, language: opts.language ?? ("SV" as const), modules: opts.modules ?? [], pack: opts.pack, theme: opts.theme ?? undefined };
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

/**
 * Raden (enheten) som öppnas vid inloggningen: den personen senast arbetade på (`last`, ur webbläsarens
 * kaka), annars den första. Null om personen inte har någon aktiv roll kvar.
 */
export async function userForLogin(accountId: string, last?: string | null): Promise<string | null> {
  const units = await unitsFor(accountId);
  return (units.find((u) => u.userId === last) ?? units[0])?.userId ?? null;
}

/** Raden personen byter till: en av hens egna aktiva rader, på en enhet i samma företag. Null om raden inte är hens. */
export async function switchTo(accountId: string, userId: string): Promise<string | null> {
  return (await unitsFor(accountId)).find((u) => u.userId === userId)?.userId ?? null;
}

/** Högst så här många enheter i ett företag. */
export const MAX_UNITS = 50;

/** Företagets enheter, i bokstavsordning, med hur många aktiva personer varje har. */
export async function companyUnits(companyId: string) {
  const units = await unscoped(() => prisma.unit.findMany({ where: { companyId }, select: { id: true, name: true, createdAt: true, _count: { select: { users: { where: { active: true, readLink: null } } } } } }));
  return units.map((u) => ({ id: u.id, name: u.name, createdAt: u.createdAt, people: u._count.users })).sort((a, b) => a.name.localeCompare(b.name, "sv"));
}

export type AddUnitResult = { ok: true; unitId: string; userId: string } | { ok: false; error: "name-used" | "too-many" };

/**
 * Lägger till en enhet i företaget (docs/grunden.md). Den som lägger till den blir ansvarig där, med samma
 * inloggning. `setup` lägger in det företagets moduler börjar med på den nya enheten (paketen ligger utanför
 * grunden, så sidan skickar med det).
 */
export async function addUnit(actor: Actor, companyId: string, name: string, by: { accountId: string; name: string }, setup?: (db: Db) => Promise<void>): Promise<AddUnitResult> {
  const units = await companyUnits(companyId);
  if (units.length >= MAX_UNITS) return { ok: false, error: "too-many" };
  if (units.some((u) => u.name.toLowerCase() === name.toLowerCase())) return { ok: false, error: "name-used" };
  const account = await prisma.account.findUnique({ where: { id: by.accountId }, select: { companyId: true } });
  if (account?.companyId !== companyId) throw new ScopeError("Inloggningen hör inte till företaget.");
  const unit = await audited(actor, (db) => db.unit.create({ data: { name, companyId } }));
  const userId = await withUnit(unit.id, () =>
    audited(actor, async (db) => {
      const user = await db.user.create({ data: { accountId: by.accountId, name: by.name, role: "ADMIN" } });
      await setup?.(db);
      return user.id;
    }),
  );
  return { ok: true, unitId: unit.id, userId };
}
