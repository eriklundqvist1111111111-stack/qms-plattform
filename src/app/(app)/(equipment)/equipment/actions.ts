"use server";

import { revalidatePath } from "next/cache";
import { asUser } from "@/core/audit";
import { todayIso } from "@/core/dates";
import { formObject } from "@/core/form";
import { messages } from "@/modules/equipment/messages";
import { checkEditSchema, checkSchema, equipmentSchema, firstError, firstField, recordSchema } from "@/modules/equipment/rules";
import { addCheck, addRecord, createEquipment, removeRecord, setCheckActive, setEquipmentActive, updateCheck, updateEquipment } from "@/modules/equipment/write";
import { requireModule } from "@/modules/guard";

export type FormState = { error: string | null; done?: number; field?: string };

const key = (id: string) => String(id).slice(0, 40);

function refresh() {
  // Utrustningen syns också på översikten, i menyn, i Året, i guiden, på avvikelserna och via QR-koden.
  revalidatePath("/", "layout");
}

/** Lägger in en utrustning. Bara den ansvariga. */
export async function addEquipment(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("equipment", { admin: true });
  const m = messages[user.lang];
  const parsed = equipmentSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m), field: firstField(parsed.error) };
  const res = await asUser(user, (db) => createEquipment(db, parsed.data));
  if (typeof res === "string") return res === "used" ? { error: m.errUsed, field: "name" } : { error: res === "user" ? m.errUserGone : m.errPlaceGone };
  refresh();
  return { error: null, done: Date.now() };
}

export async function editEquipment(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("equipment", { admin: true });
  const m = messages[user.lang];
  const parsed = equipmentSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m), field: firstField(parsed.error) };
  const res = await asUser(user, (db) => updateEquipment(db, key(id), parsed.data));
  if (res !== "ok") return { error: res === "used" ? m.errUsed : res === "user" ? m.errUserGone : res === "place" ? m.errPlaceGone : m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

/** Markerar att en utrustning inte används längre, eller används igen. */
export async function equipmentActive(id: string, active: boolean): Promise<void> {
  const user = await requireModule("equipment", { admin: true });
  await asUser(user, (db) => setEquipmentActive(db, key(id), active === true));
  refresh();
}

/** Lägger till något som ska göras regelbundet: vad, hur ofta och om det spärrar. Bara den ansvariga. */
export async function createCheck(equipmentId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("equipment", { admin: true });
  const m = messages[user.lang];
  const parsed = checkSchema(todayIso()).safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m), field: firstField(parsed.error) };
  if ((await asUser(user, (db) => addCheck(db, user, key(equipmentId), parsed.data))) === "gone") return { error: m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

export async function editCheck(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("equipment", { admin: true });
  const m = messages[user.lang];
  const parsed = checkEditSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m), field: firstField(parsed.error) };
  if ((await asUser(user, (db) => updateCheck(db, key(id), parsed.data))) === "gone") return { error: m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

/** Gäller inte längre, eller gäller igen. */
export async function checkActive(id: string, active: boolean): Promise<void> {
  const user = await requireModule("equipment", { admin: true });
  await asUser(user, (db) => setCheckActive(db, key(id), active === true));
  refresh();
}

/** Registrerar att det är gjort. Alla som kan skriva. */
export async function createRecord(checkId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("equipment", { write: true });
  const m = messages[user.lang];
  const parsed = recordSchema(todayIso()).safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m), field: firstField(parsed.error) };
  if ((await asUser(user, (db) => addRecord(db, user, key(checkId), parsed.data))) === "gone") return { error: m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

/** Tar bort ett tillfälle som lagts in fel. Bara den ansvariga. */
export async function deleteRecord(id: string): Promise<void> {
  const user = await requireModule("equipment", { admin: true });
  await asUser(user, (db) => removeRecord(db, key(id)));
  refresh();
}
