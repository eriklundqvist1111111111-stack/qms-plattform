"use server";

import { revalidatePath } from "next/cache";
import { asUser } from "@/core/audit";
import { formObject } from "@/core/form";
import { crisisContent } from "@/modules/crisis/content-for";
import { messages } from "@/modules/crisis/messages";
import { contactSchema, firstError, stepsSchema } from "@/modules/crisis/rules";
import { addContact, adoptPlan, removeContact, resetRoutine, saveRoutine } from "@/modules/crisis/write";
import { requireModule } from "@/modules/guard";

export type FormState = { error: string | null; done?: number };

const key = (id: string) => String(id).slice(0, 40);

function refresh() {
  // Krisplanen syns också på översikten, i menyn, i Året, i guiden och i kravlistorna.
  revalidatePath("/", "layout");
}

/** Ett nummer i telefonlistan. Bara den ansvariga. */
export async function newContact(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("crisis", { admin: true });
  const m = messages[user.lang];
  const parsed = contactSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  if ((await asUser(user, (db) => addContact(db, parsed.data))) === "full") return { error: m.errTooMany };
  refresh();
  return { error: null, done: Date.now() };
}

export async function deleteContact(id: string): Promise<void> {
  const user = await requireModule("crisis", { admin: true });
  await asUser(user, (db) => removeContact(db, key(id)));
  refresh();
}

/** Enhetens egna steg i en rutin. Rutinen måste finnas i företagets innehåll. Bara den ansvariga. */
export async function saveSteps(routine: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("crisis", { admin: true });
  const m = messages[user.lang];
  if (!crisisContent(user.pack).routines.some((r) => r.key === routine)) return { error: m.errRoutine };
  const parsed = stepsSchema.safeParse(String(form.get("steps") ?? ""));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  await asUser(user, (db) => saveRoutine(db, routine, parsed.data));
  refresh();
  return { error: null, done: Date.now() };
}

/** Tillbaka till förslaget. */
export async function resetSteps(routine: string): Promise<void> {
  const user = await requireModule("crisis", { admin: true });
  await asUser(user, (db) => resetRoutine(db, key(routine)));
  refresh();
}

/** Den ansvariga fastställer krisplanen, eller har gått igenom den igen. */
export async function adopt(): Promise<string | null> {
  const user = await requireModule("crisis", { admin: true });
  const res = await asUser(user, (db) => adoptPlan(db, { id: user.id, name: user.name }));
  refresh();
  return res === "contact" ? messages[user.lang].errNoContact : null;
}
