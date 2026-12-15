"use server";

import { revalidatePath } from "next/cache";
import { asUser } from "@/core/audit";
import { fromIso, todayIso } from "@/core/dates";
import { formObject } from "@/core/form";
import { fireContent } from "@/modules/fire/content-for";
import { messages } from "@/modules/fire/messages";
import { drillSchema, firstError, sectionSchemas, SECTIONS, type Section } from "@/modules/fire/rules";
import { saveDrill, saveInfo } from "@/modules/fire/write";
import { requireModule } from "@/modules/guard";

export type FormState = { error: string | null; done?: number };

function refresh() {
  // Brandskyddet syns också på översikten, i Året och i guiden.
  revalidatePath("/", "layout");
}

/** Sparar en del av "Så har vi det". Bara den ansvariga. */
export async function saveSection(section: Section, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("fire", { admin: true });
  const m = messages[user.lang];
  if (!(SECTIONS as readonly string[]).includes(section)) return { error: m.errSave };
  const parsed = sectionSchemas[section].safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const { trainingAt, ...rest } = parsed.data as { trainingAt?: string } & Record<string, string>;
  await asUser(user, (db) => saveInfo(db, { ...rest, ...(trainingAt ? { trainingAt: fromIso(trainingAt) } : {}) }));
  refresh();
  return { error: null, done: Date.now() };
}

/** Registrerar en utrymningsövning. Alla som kan skriva. Punkterna som bockas av måste finnas i modulens lista. */
export async function createDrill(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("fire", { write: true });
  const m = messages[user.lang];
  const checks = form.getAll("checks").filter((v): v is string => typeof v === "string");
  const parsed = drillSchema(fireContent(user.pack).drill.map((d) => d.key), todayIso()).safeParse({ ...formObject(form), checks });
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  await asUser(user, (db) => saveDrill(db, user, parsed.data));
  refresh();
  return { error: null, done: Date.now() };
}
