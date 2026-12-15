"use server";

import { revalidatePath } from "next/cache";
import { asUser } from "@/core/audit";
import { todayIso } from "@/core/dates";
import { formObject } from "@/core/form";
import { requireModule } from "@/modules/guard";
import { suppliersContent } from "@/modules/suppliers/content-for";
import { messages } from "@/modules/suppliers/messages";
import { certSchema, firstError, reviewSchema, supplierSchema } from "@/modules/suppliers/rules";
import { addCert, createSupplier, removeCert, saveReview, setSupplierActive, updateCert, updateSupplier } from "@/modules/suppliers/write";

export type FormState = { error: string | null; done?: number };

const key = (id: string) => String(id).slice(0, 40);

function refresh() {
  // Leverantörerna syns också på översikten, i menyn, i Året, i guiden och på avvikelserna.
  revalidatePath("/", "layout");
}

/** Lägger in en leverantör. Bara den ansvariga. */
export async function addSupplier(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("suppliers", { admin: true });
  const m = messages[user.lang];
  const parsed = supplierSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const res = await asUser(user, (db) => createSupplier(db, parsed.data));
  if (res === "used") return { error: m.errUsed };
  if (res === "user") return { error: m.errUserGone };
  refresh();
  return { error: null, done: Date.now() };
}

export async function editSupplier(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("suppliers", { admin: true });
  const m = messages[user.lang];
  const parsed = supplierSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const res = await asUser(user, (db) => updateSupplier(db, key(id), parsed.data));
  if (res !== "ok") return { error: res === "used" ? m.errUsed : res === "user" ? m.errUserGone : m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

/** Markerar att en leverantör inte används längre, eller används igen. */
export async function supplierActive(id: string, active: boolean): Promise<void> {
  const user = await requireModule("suppliers", { admin: true });
  await asUser(user, (db) => setSupplierActive(db, key(id), active === true));
  refresh();
}

/** Lägger in ett intyg eller avtal. Alla som kan skriva. */
export async function createCert(supplierId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("suppliers", { write: true });
  const m = messages[user.lang];
  const parsed = certSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  if ((await asUser(user, (db) => addCert(db, key(supplierId), parsed.data))) === "gone") return { error: m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

/** Ändrar ett intyg, till exempel när det har förnyats. */
export async function editCert(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("suppliers", { write: true });
  const m = messages[user.lang];
  const parsed = certSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  if ((await asUser(user, (db) => updateCert(db, key(id), parsed.data))) === "gone") return { error: m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

/** Tar bort ett intyg ur listan. Bara den ansvariga. */
export async function deleteCert(id: string): Promise<void> {
  const user = await requireModule("suppliers", { admin: true });
  await asUser(user, (db) => removeCert(db, key(id)));
  refresh();
}

/** Sparar en bedömning. Alla som kan skriva. Punkterna som bockas av måste finnas i modulens lista. */
export async function createReview(supplierId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("suppliers", { write: true });
  const m = messages[user.lang];
  const checks = form.getAll("checks").filter((v): v is string => typeof v === "string");
  const parsed = reviewSchema(suppliersContent(user.pack).review.map((p) => p.key), todayIso()).safeParse({ ...formObject(form), checks });
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  if ((await asUser(user, (db) => saveReview(db, user, key(supplierId), parsed.data))) === "gone") return { error: m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}
