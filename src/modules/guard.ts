/** Varje sida och åtgärd i en modul börjar med `requireModule`: är modulen inte påslagen finns sidan inte. */
import "server-only";
import { notFound } from "next/navigation";
import { requireUser, type SessionUser } from "@/core/auth";
import { isModuleOn } from "@/core/modules";
import { MODULES } from "./registry";

export async function requireModule(key: string, opts: { admin?: boolean; write?: boolean } = {}): Promise<SessionUser> {
  const user = await requireUser(opts);
  if (!isModuleOn(MODULES, user, key)) notFound();
  return user;
}
