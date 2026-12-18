"use server";

import { trashAction } from "@/core/trash-store";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { asUser, type Db } from "@/core/audit";
import { requireUser } from "@/core/auth";
import { dayKey, parseDay } from "@/core/format";
import { prisma } from "@/core/db";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";

const Id = z.string().min(1).max(40);
const Fields = z.object({
  title: z.string().trim().min(2).max(200),
  responsibleId: z.string().max(40),
  dueDate: z.string().max(10),
});

/** Ansvarig måste vara en aktiv användare på enheten (spärren ser till att den är på enheten). */
async function checkResponsible(db: Db, id: string): Promise<string | null> {
  if (!id) return null;
  const u = await db.user.findFirst({ where: { id, active: true }, select: { id: true } });
  return u?.id ?? null;
}

function done() {
  revalidatePath("/plan");
  revalidatePath("/overview");
}

/** Bockar av en åtgärd, med en kommentar om hur det blev. */
export async function completeAction(id: string, comment: string): Promise<string | null> {
  const user = await requireUser({ write: true });
  const { m } = await getT();
  if (!Id.safeParse(id).success) return m.plan.errGone;
  const text = comment.trim().slice(0, 1000) || null;
  const n = await asUser(user, (db) => db.action.updateMany({ where: { id, doneAt: null }, data: { doneAt: new Date(), doneById: user.id, doneComment: text } }));
  done();
  return n.count === 0 ? m.plan.errAlreadyDone : null;
}

/** Öppnar en klar åtgärd igen. */
export async function reopenAction(id: string): Promise<void> {
  const user = await requireUser({ write: true });
  if (!Id.safeParse(id).success) return;
  await asUser(user, (db) => db.action.updateMany({ where: { id }, data: { doneAt: null, doneById: null, doneComment: null } }));
  done();
}

export type FormState = { error: string | null; ok?: number; field?: string };

/** Så många dagar bakåt får en åtgärds datum ligga när det sätts. */
const PAST_DAYS = 30;

/**
 * Ett datum långt bak i tiden är oftast ett skrivfel (fel år), och stoppas. Några veckor bakåt går bra: en
 * åtgärd som bestämdes på ett möte kan läggas in i efterhand. En åtgärd som redan är försenad får behålla sitt
 * datum när något annat ändras.
 */
function pastDue(dueDate: string, kept: Date | null = null): boolean {
  const limit = dayKey(new Date(Date.now() - PAST_DAYS * 86_400_000));
  return /^\d{4}-\d{2}-\d{2}$/.test(dueDate) && dueDate < limit && !(kept && dayKey(kept) === dueDate);
}

function read(form: FormData) {
  return Fields.safeParse({ title: form.get("title"), responsibleId: form.get("responsibleId") ?? "", dueDate: form.get("dueDate") ?? "" });
}

/** Ny åtgärd för hand. */
export async function createAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser({ write: true });
  const { m } = await getT();
  const parsed = read(form);
  if (!parsed.success) return { error: m.plan.errTitle, field: "title" };
  if (pastDue(parsed.data.dueDate)) return { error: m.plan.errPastDue, field: "dueDate" };
  await asUser(user, async (db) => {
    const responsibleId = await checkResponsible(db, parsed.data.responsibleId);
    await db.action.create({ data: { title: parsed.data.title, source: "manual", responsibleId, dueDate: parseDay(parsed.data.dueDate) } });
  });
  done();
  return { error: null, ok: Date.now() };
}

/** Ändrar vad, vem och när. */
export async function updateAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser({ write: true });
  const { m } = await getT();
  const id = String(form.get("id") ?? "");
  const parsed = read(form);
  if (!Id.safeParse(id).success) return { error: m.plan.errGone };
  if (!parsed.success) return { error: m.plan.errTitle, field: "title" };
  const before = await withUnit(user.unitId, () => prisma.action.findFirst({ where: { id }, select: { dueDate: true } }));
  if (pastDue(parsed.data.dueDate, before?.dueDate)) return { error: m.plan.errPastDue, field: "dueDate" };
  await asUser(user, async (db) => {
    const responsibleId = await checkResponsible(db, parsed.data.responsibleId);
    await db.action.updateMany({ where: { id }, data: { title: parsed.data.title, responsibleId, dueDate: parseDay(parsed.data.dueDate) } });
  });
  done();
  return { error: null, ok: Date.now() };
}

/** Tar bort en åtgärd som lagts in för hand. Bara ansvariga; en moduls åtgärder sköts i modulen. */
export async function deleteAction(id: string): Promise<void> {
  const user = await requireUser({ admin: true });
  if (!Id.safeParse(id).success) return;
  // Papperskorgen (docs/papperskorg.md): åtgärden ligger kvar i 30 dagar och kan återställas.
  await asUser(user, (db) => trashAction(db, id, user.name));
  done();
}
