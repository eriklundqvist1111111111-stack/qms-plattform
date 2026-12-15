"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asUser } from "@/core/audit";
import { formObject } from "@/core/form";
import { fmt } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { excursionsContent } from "@/modules/excursions/content-for";
import type { DepartResult } from "@/modules/excursions/depart-form";
import { messages } from "@/modules/excursions/messages";
import { firstError, ownLines, returnSchema, siteSchema } from "@/modules/excursions/rules";
import { readDeparture } from "@/modules/excursions/store";
import { removeExcursion, removeSite, returnExcursion, saveOwnChecks, saveSite, startExcursion } from "@/modules/excursions/write";
import { requireModule } from "@/modules/guard";

export type FormState = { error: string | null; done?: number };

const key = (id: string) => String(id).slice(0, 40);

function refresh() {
  // Utflykterna syns också på översikten, i menyn, i guiden och i kravlistorna.
  revalidatePath("/", "layout");
}

/** Avfärden i appen: alla som kan skriva. Kontrollens punkter och målet hämtas ur databasen. */
export async function depart(form: FormData): Promise<DepartResult> {
  const user = await requireModule("excursions", { write: true });
  const m = messages[user.lang];
  const read = await withUnit(user.unitId, () => readDeparture(form, excursionsContent(user.pack), user.lang, m));
  if ("error" in read) return read;
  const d = read.data;
  const made = await asUser(user, (db) => startExcursion(db, { ...d, by: { id: user.id, name: user.name }, source: "app" }));
  refresh();
  return { id: made.id, site: d.siteName, children: d.children, adults: d.adults, startedAt: made.startedAt.toISOString() };
}

/** Hemkomsten i appen: hur många barn som räknades. Stämmer inte antalet måste det förklaras. */
export async function comeBack(id: string, form: FormData): Promise<string | null> {
  const user = await requireModule("excursions", { write: true });
  const m = messages[user.lang];
  const parsed = returnSchema.safeParse(formObject(form));
  if (!parsed.success) return firstError(parsed.error, m);
  const res = await asUser(user, (db) => returnExcursion(db, { id: key(id) }, { ...parsed.data, byName: user.name }));
  if (res.kind === "gone") return m.errNotFound;
  if (res.kind === "count") return fmt(m.errCountNote, { children: res.children, returned: parsed.data.returned });
  refresh();
  return null;
}

/** Tar bort en utflykt som lagts in fel. Bara den ansvariga. */
export async function deleteExcursion(id: string): Promise<void> {
  const user = await requireModule("excursions", { admin: true });
  await asUser(user, (db) => removeExcursion(db, key(id)));
  refresh();
  redirect("/excursions");
}

/** Sparar ett utflyktsmål, ett nytt (`id` null) eller ett som finns. Alla som kan skriva. */
export async function saveSiteForm(id: string | null, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("excursions", { write: true });
  const m = messages[user.lang];
  const hazards = form.getAll("hazards").filter((v): v is string => typeof v === "string");
  const parsed = siteSchema(excursionsContent(user.pack).hazards.map((h) => h.key)).safeParse({ ...formObject(form), hazards });
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  if ((await asUser(user, (db) => saveSite(db, id ? key(id) : null, parsed.data))) === "gone") return { error: m.errSiteGone };
  refresh();
  return { error: null, done: Date.now() };
}

/** Tar bort ett utflyktsmål. Bara den ansvariga. Utflykterna dit står kvar. */
export async function deleteSite(id: string): Promise<void> {
  const user = await requireModule("excursions", { admin: true });
  await asUser(user, (db) => removeSite(db, key(id)));
  refresh();
  redirect("/excursions");
}

/** Förskolans egna punkter i kontrollen före avfärd. Bara den ansvariga. */
export async function saveChecks(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("excursions", { admin: true });
  const text = String(form.get("checks") ?? "").slice(0, 4000);
  await asUser(user, (db) => saveOwnChecks(db, ownLines(text)));
  refresh();
  return { error: null, done: Date.now() };
}
