/** Varje sida och åtgärd i en modul börjar med `requireModule`: är modulen inte påslagen finns sidan inte. */
import "server-only";
import { notFound, redirect } from "next/navigation";
import { levelFor, roleIn } from "@/core/access";
import { requireUser, type SessionUser } from "@/core/auth";
import { isModuleOn } from "@/core/modules";
import { MODULES } from "./registry";

/**
 * Den inloggade, som hen är i modulen (docs/grunden.md, Behörighet per roll):
 * - är modulen avstängd, eller ser rollen den inte, finns sidan inte;
 * - får rollen bara se modulen är personen en läsare där, så att sidorna inte visar något att ändra med;
 * - `write` och `admin` kräver att rollen får arbeta i modulen, respektive att personen är ansvarig.
 */
export async function requireModule(key: string, opts: { admin?: boolean; write?: boolean; pausedToo?: boolean } = {}): Promise<SessionUser> {
  const user = await requireUser({ admin: opts.admin, pausedToo: opts.pausedToo });
  if (!isModuleOn(MODULES, user, key)) notFound();
  const level = levelFor(user.role, key, user.access);
  if (level === "none") notFound();
  if (opts.write && level !== "write") redirect("/overview");
  return { ...user, role: roleIn(user.role, key, user.access) };
}
