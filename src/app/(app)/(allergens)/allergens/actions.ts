"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asUser } from "@/core/audit";
import { messages } from "@/modules/allergens/messages";
import { dishFields, dishSchema, firstError } from "@/modules/allergens/rules";
import { createDish, removeDish, reviewList, updateDish } from "@/modules/allergens/write";
import { requireModule } from "@/modules/guard";

export type FormState = { error: string | null; done?: number };

const key = (id: string) => String(id).slice(0, 40);

function refresh() {
  // Listan syns också på översikten, i menyn, i Året, i guiden, i kravlistorna och på gästernas sida.
  revalidatePath("/", "layout");
}

/** Lägger till en rätt. Alla som kan skriva: det är ofta kocken som vet. */
export async function addDish(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("allergens", { write: true });
  const m = messages[user.lang];
  const parsed = dishSchema.safeParse(dishFields(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const res = await asUser(user, (db) => createDish(db, parsed.data));
  if (typeof res === "string") return { error: res === "used" ? m.errUsed : m.errTooMany };
  refresh();
  return { error: null, done: Date.now() };
}

export async function editDish(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("allergens", { write: true });
  const m = messages[user.lang];
  const parsed = dishSchema.safeParse(dishFields(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const res = await asUser(user, (db) => updateDish(db, key(id), parsed.data));
  if (res !== "ok") return { error: res === "used" ? m.errUsed : m.errNotFound };
  refresh();
  redirect("/allergens");
}

/** Tar bort en rätt som inte serveras längre. */
export async function deleteDish(id: string): Promise<void> {
  const user = await requireModule("allergens", { write: true });
  await asUser(user, (db) => removeDish(db, key(id)));
  refresh();
  redirect("/allergens");
}

/** Hela listan stämmer. Alla som kan skriva, med namnet sparat. */
export async function confirmList(): Promise<void> {
  const user = await requireModule("allergens", { write: true });
  await asUser(user, (db) => reviewList(db, user));
  refresh();
}
