"use server";

import { revalidatePath } from "next/cache";
import { asUser } from "@/core/audit";
import { todayIso } from "@/core/dates";
import { formObject } from "@/core/form";
import { competenceContent } from "@/modules/competence/content-for";
import { messages } from "@/modules/competence/messages";
import { firstError, recordSchema, skillSchema, staffSchema } from "@/modules/competence/rules";
import { addRecords, createSkill, createStaff, removeRecord, removeIntroRun, setIntroPoint, setIntroQr, setSkillActive, setStaffActive, updateSkill, updateStaff } from "@/modules/competence/write";
import { requireModule } from "@/modules/guard";

export type FormState = { error: string | null; done?: number; n?: number };

function refresh() {
  // Kompetensen syns också på översikten, i menyn, i Året och i guiden.
  revalidatePath("/", "layout");
}

/** Lägger in en person i registret. Bara den ansvariga. */
export async function addStaff(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("competence", { admin: true });
  const m = messages[user.lang];
  const parsed = staffSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const res = await asUser(user, (db) => createStaff(db, parsed.data));
  if (res === "used") return { error: m.errStaffUsed };
  if (res === "user") return { error: m.errUserGone };
  refresh();
  return { error: null, done: Date.now() };
}

export async function editStaff(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("competence", { admin: true });
  const m = messages[user.lang];
  const parsed = staffSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const res = await asUser(user, (db) => updateStaff(db, id, parsed.data));
  if (res !== "ok") return { error: res === "used" ? m.errStaffUsed : res === "user" ? m.errUserGone : m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

/** Markerar att någon har slutat, eller arbetar här igen. */
export async function staffActive(id: string, active: boolean): Promise<void> {
  const user = await requireModule("competence", { admin: true });
  await asUser(user, (db) => setStaffActive(db, id, active));
  refresh();
}

/** Bockar av eller ur en punkt i introduktionen. Alla som kan skriva. Punkten måste finnas i modulens lista. */
export async function introPoint(id: string, key: string, done: boolean): Promise<void> {
  const user = await requireModule("competence", { write: true });
  await asUser(user, (db) => setIntroPoint(db, id, competenceContent(user.pack).intro, key, done));
  refresh();
}

export async function addSkill(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("competence", { admin: true });
  const m = messages[user.lang];
  const parsed = skillSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  if ((await asUser(user, (db) => createSkill(db, parsed.data))) === "used") return { error: m.errSkillUsed };
  refresh();
  return { error: null, done: Date.now() };
}

export async function editSkill(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("competence", { admin: true });
  const m = messages[user.lang];
  const parsed = skillSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const res = await asUser(user, (db) => updateSkill(db, id, parsed.data));
  if (res !== "ok") return { error: res === "used" ? m.errSkillUsed : m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

export async function skillActive(id: string, active: boolean): Promise<void> {
  const user = await requireModule("competence", { admin: true });
  await asUser(user, (db) => setSkillActive(db, id, active));
  refresh();
}

/** Registrerar en kurs eller ett intyg för en eller flera personer. Alla som kan skriva. */
export async function addRecord(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("competence", { write: true });
  const m = messages[user.lang];
  const staffIds = form.getAll("staffIds").filter((v): v is string => typeof v === "string");
  const parsed = recordSchema(todayIso()).safeParse({ ...formObject(form), staffIds });
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const n = await asUser(user, (db) => addRecords(db, parsed.data));
  if (n === "skill") return { error: m.errSkill };
  if (n === 0) return { error: m.errStaff };
  refresh();
  return { error: null, done: Date.now(), n };
}

/** Tar bort ett tillfälle som lagts in fel. Bara den ansvariga. */
export async function deleteRecord(id: string): Promise<void> {
  const user = await requireModule("competence", { admin: true });
  await asUser(user, (db) => removeRecord(db, id));
  refresh();
}

/** Slår på eller av introduktionen via platsernas QR-koder. Bara den ansvariga. */
export async function introQr(on: boolean): Promise<void> {
  const user = await requireModule("competence", { admin: true });
  await asUser(user, (db) => setIntroQr(db, on));
  refresh();
}

/** Tar bort en rad bland dem som har gått igenom introduktionen via QR-koden. Bara den ansvariga. */
export async function deleteIntroRun(id: string): Promise<void> {
  const user = await requireModule("competence", { admin: true });
  await asUser(user, (db) => removeIntroRun(db, String(id).slice(0, 40)));
  refresh();
}
