"use server";

import { revalidatePath } from "next/cache";
import { asUser } from "@/core/audit";
import { fileStore, removeFile } from "@/core/files";
import { withUnit } from "@/core/scope";
import { attachFile, detachFile, ownUploadPath, removeStray } from "@/modules/equipment/files";
import { todayIso } from "@/core/dates";
import { formObject } from "@/core/form";
import { messages } from "@/modules/equipment/messages";
import { checkEditSchema, checkSchema, equipmentSchema, firstError, firstField, recordSchema } from "@/modules/equipment/rules";
import { addCheck, addRecord, createEquipment, removeRecord, setCheckActive, setEquipmentActive, updateCheck, updateEquipment } from "@/modules/equipment/write";
import { requireModule } from "@/modules/guard";

export type FormState = { error: string | null; done?: number; field?: string; id?: string };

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
  const made = await asUser(user, (db) => addRecord(db, user, key(checkId), parsed.data));
  if (made === "gone") return { error: m.errNotFound };
  refresh();
  // Tillfällets id går tillbaka, så att formuläret kan bifoga filen till det.
  return { error: null, done: Date.now(), id: made.id };
}

/** Tar bort ett tillfälle som lagts in fel. Bara den ansvariga. */
export async function deleteRecord(id: string): Promise<void> {
  const user = await requireModule("equipment", { admin: true });
  const file = await asUser(user, (db) => removeRecord(db, key(id)));
  if (file) await removeFile(file);
  refresh();
}

/**
 * Kopplar en fil som just har laddats upp till ett tillfälle (docs/utrustning.md). Servern kontrollerar att
 * filen finns i lagringen, på en plats som hör till enheten och tillfället. Svarar med en feltext, eller null.
 */
export async function attachRecordFile(recordId: string, pathname: string, name: string): Promise<string | null> {
  const user = await requireModule("equipment", { write: true });
  const m = messages[user.lang];
  if (!user.fileUpload || user.isDemo || !fileStore()) return m.errFileOff;
  const rid = key(recordId);
  const path = String(pathname).slice(0, 400);
  // Platsen kommer från webbläsaren: inget rörs som inte ligger under enhetens egen mapp för tillfället.
  if (!ownUploadPath(user.unitId, rid, path)) return m.errFileUpload;
  const res = await asUser(user, (db) => attachFile(db, user.unitId, user, rid, path, String(name).slice(0, 110)));
  if (res !== "ok") {
    // En fil som inte gick att koppla ska inte ligga kvar i lagringen (men aldrig en fil som redan är sparad).
    if (res !== "missing" && res !== "bad") await withUnit(user.unitId, () => removeStray(path));
    return res === "has-file" ? m.errFileHas : res === "gone" ? m.errNotFound : m.errFileUpload;
  }
  refresh();
  return null;
}

/** Tar bort filen från ett tillfälle. Bara den ansvariga, som för tillfället självt. */
export async function removeRecordFile(fileId: string): Promise<void> {
  const user = await requireModule("equipment", { admin: true });
  await asUser(user, (db) => detachFile(db, key(fileId)));
  refresh();
}

/** Slår på uppladdning av filer för företaget. Bara den ansvariga. Stängs av under Dokument. */
export async function turnOnUpload(): Promise<string | null> {
  const user = await requireModule("equipment", { admin: true });
  const m = messages[user.lang];
  if (user.isDemo) return m.uploadDemo;
  if (!fileStore()) return m.uploadNoStore;
  // Företaget är en gemensam tabell: det pekas ut med den inloggades eget företag.
  await asUser(user, (db) => db.company.update({ where: { id: user.companyId }, data: { fileUpload: true } }));
  refresh();
  return null;
}
