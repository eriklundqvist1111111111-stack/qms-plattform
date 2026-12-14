"use server";

import { revalidatePath } from "next/cache";
import { baseUrl } from "@/core/base-url";
import { addDemoRequest, createDemoLink, deleteDemoRequest } from "@/core/demo-request-store";
import { demoRequestSchema } from "@/core/demo-requests";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { WINDOW_MINUTES } from "@/core/login-limit";
import { ownerLogin, ownerLogout, requireOwner } from "@/core/owner";

export type KeyState = { error?: string };
export type LinkState = { error?: string; link?: string; name?: string; email?: string };
export type AddState = { error?: string; ok?: number };

/** Öppnar ägarsidan med nyckeln. Fem fel på en kvart låser den en stund. */
export async function openOwner(_prev: KeyState, form: FormData): Promise<KeyState> {
  const o = (await getT()).m.owner;
  const result = await ownerLogin(String(form.get("key") ?? ""));
  if (result === "ok") {
    revalidatePath("/owner");
    return {};
  }
  return { error: result === "locked" ? fmt(o.locked, { minutes: WINDOW_MINUTES }) : result === "off" ? o.notSet : o.wrongKey };
}

export async function lockOwner(): Promise<void> {
  await ownerLogout();
  revalidatePath("/owner");
}

/** Skapar en personlig demolänk. Den visas bara nu: i databasen finns bara en hash. */
export async function makeDemoLink(id: string, _prev: LinkState): Promise<LinkState> {
  await requireOwner();
  const created = await createDemoLink(id);
  if (!created) return { error: (await getT()).m.owner.gone };
  revalidatePath("/owner");
  return { link: `${await baseUrl()}/demo/${created.token}`, name: created.name, email: created.email };
}

export async function removeDemoRequest(id: string): Promise<void> {
  await requireOwner();
  await deleteDemoRequest(id);
  revalidatePath("/owner");
}

/** Ägaren lägger in någon själv, t.ex. efter ett samtal. */
export async function addByOwner(_prev: AddState, form: FormData): Promise<AddState> {
  await requireOwner();
  const { m, lang } = await getT();
  const parsed = demoRequestSchema.safeParse({ name: form.get("name"), company: form.get("company"), email: form.get("email") });
  if (!parsed.success) return { error: m.start.demoErr };
  await addDemoRequest(parsed.data, { language: lang === "en" ? "EN" : "SV", limit: false });
  revalidatePath("/owner");
  return { ok: Date.now() };
}
