"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asUser, type Db } from "@/core/audit";
import { addMonths, fromIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { formObject } from "@/core/form";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { messages } from "@/modules/year/messages";
import { activitySchema, doneSchema, firstError } from "@/modules/year/rules";

export type FormState = { error: string | null; done?: number };

/** Den inloggade (med skrivrätt) och modulens texter på företagets språk. Stoppar om modulen är avstängd. */
async function writer(opts: { admin?: boolean } = {}) {
  const user = await requireModule("year", opts.admin ? { admin: true } : { write: true });
  return { user, m: messages[user.lang] };
}

/** Den ansvariga ska höra till enheten och vara aktiv (spärren gör att andras inte hittas). */
async function ownerOf(db: Db, ownerId: string): Promise<string | null> {
  if (!ownerId) return null;
  return (await db.user.findFirst({ where: { id: ownerId, active: true }, select: { id: true } }))?.id ?? null;
}

export async function createActivity(_prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const a = activitySchema.safeParse(formObject(form));
  if (!a.success) return { error: firstError(a.error, m) };
  const { name, intervalMonths, nextAt, ownerId, note } = a.data;
  const id = await asUser(user, async (db) => (await db.activity.create({ data: { name, intervalMonths, note, nextAt: fromIso(nextAt), ownerId: await ownerOf(db, ownerId) } })).id);
  revalidatePath("/", "layout");
  redirect(`/year/${id}`);
}

export async function updateActivity(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const a = activitySchema.safeParse(formObject(form));
  if (!a.success) return { error: firstError(a.error, m) };
  const { name, intervalMonths, nextAt, ownerId, note } = a.data;
  const n = await asUser(user, async (db) => (await db.activity.updateMany({ where: { id }, data: { name, intervalMonths, note, nextAt: fromIso(nextAt), ownerId: await ownerOf(db, ownerId) } })).count);
  if (n === 0) return { error: m.errNotFound };
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** Markerar aktiviteten som gjord. Nästa gång blir dagen då den gjordes plus intervallet. */
export async function completeActivity(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer();
  const d = doneSchema.safeParse(formObject(form));
  if (!d.success) return { error: firstError(d.error, m) };
  const { doneAt, note } = d.data;
  if (doneAt > todayIso()) return { error: m.errFuture };
  const activity = await withUnit(user.unitId, () => prisma.activity.findFirst({ where: { id }, select: { intervalMonths: true } }));
  if (!activity) return { error: m.errNotFound };
  await asUser(user, async (db) => {
    await db.activityCompletion.create({ data: { activityId: id, doneAt: fromIso(doneAt), note, userId: user.id } });
    await db.activity.updateMany({ where: { id }, data: { nextAt: fromIso(addMonths(doneAt, activity.intervalMonths)) } });
  });
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** Tar bort en aktivitet med sin historik, t.ex. en som lades in av misstag. Bara den ansvariga. */
export async function deleteActivity(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, m } = await writer({ admin: true });
  if (form.get("confirm") !== "1") return { error: m.errConfirm };
  const n = await asUser(user, async (db) => {
    await db.activityCompletion.deleteMany({ where: { activityId: id } });
    return (await db.activity.deleteMany({ where: { id } })).count;
  });
  if (n === 0) return { error: m.errNotFound };
  revalidatePath("/", "layout");
  redirect("/year");
}
