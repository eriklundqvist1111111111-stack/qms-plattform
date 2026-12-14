"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asUser, type Db } from "@/core/audit";
import { fromIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { formObject } from "@/core/form";
import { withRetry } from "@/core/retry";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/checks/messages";
import type { RunState } from "@/modules/checks/run-form";
import { readRun } from "@/modules/checks/run-input";
import { saveRun } from "@/modules/checks/run-write";
import { checklistSchema, firstError } from "@/modules/checks/rules";
import { requireModule } from "@/modules/guard";
import { issueReceiver } from "@/modules/hook-registry";

export type FormState = { error: string | null; done?: number };

const isUnique = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/** Det som skickats in om en checklista, kontrollerat mot enheten (spärren gör att andras inte hittas). */
async function fields(db: Db, form: FormData, m: (typeof messages)["sv"]) {
  const parsed = checklistSchema.safeParse(formObject(form));
  if (!parsed.success) return firstError(parsed.error, m);
  const { ownerId, placeId, nextAt, ...rest } = parsed.data;
  const owner = ownerId ? await db.user.findFirst({ where: { id: ownerId, active: true }, select: { id: true } }) : null;
  const place = placeId ? await db.place.findFirst({ where: { id: placeId, active: true }, select: { id: true } }) : null;
  // Utan plats finns det ingen QR-kod att göra kontrollen från.
  if (rest.viaQr && !place) return m.errQrPlace;
  return { ...rest, nextAt: fromIso(nextAt), ownerId: owner?.id ?? null, placeId: place?.id ?? null };
}

/** Ny checklista. Bara den ansvariga. */
export async function createChecklist(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("checks", { admin: true });
  const m = messages[user.lang];
  let result: string | { id: string };
  try {
    result = await asUser(user, async (db) => {
      const data = await fields(db, form, m);
      return typeof data === "string" ? data : db.checklist.create({ data, select: { id: true } });
    });
  } catch (e) {
    if (isUnique(e)) return { error: m.errNameUsed };
    throw e;
  }
  if (typeof result === "string") return { error: result };
  revalidatePath("/", "layout");
  redirect(`/checks/${result.id}`);
}

/** Ändrar checklistan. Protokollen som redan finns ändras inte: de har punkterna som de löd då. */
export async function updateChecklist(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("checks", { admin: true });
  const m = messages[user.lang];
  try {
    const result = await asUser(user, async (db) => {
      const data = await fields(db, form, m);
      return typeof data === "string" ? data : (await db.checklist.updateMany({ where: { id }, data })).count;
    });
    if (typeof result === "string") return { error: result };
    if (result === 0) return { error: m.errNotFound };
  } catch (e) {
    if (isUnique(e)) return { error: m.errNameUsed };
    throw e;
  }
  revalidatePath("/", "layout");
  return { error: null, done: Date.now() };
}

/** Stänger av eller sätter på en checklista. En avstängd påminner inte, men protokollen ligger kvar. */
export async function setChecklistActive(id: string, active: boolean): Promise<void> {
  const user = await requireModule("checks", { admin: true });
  await asUser(user, (db) => db.checklist.updateMany({ where: { id }, data: { active } }));
  revalidatePath("/", "layout");
}

/** En genomförd kontroll, av någon som är inloggad. Punkterna kommer från checklistan, inte från formuläret. */
export async function runChecklist(id: string, _prev: RunState, form: FormData): Promise<RunState> {
  const user = await requireModule("checks", { write: true });
  const m = messages[user.lang];
  const checklist = await withUnit(user.unitId, () => prisma.checklist.findFirst({ where: { id, active: true }, select: { id: true, name: true, interval: true, items: true, place: { select: { id: true, name: true } } } }));
  if (!checklist) return { error: m.errNotFound };
  const input = await readRun(checklist.items, form, m);
  if ("error" in input) return { error: input.error };
  const run = await withRetry(() => asUser(user, (db) => saveRun(db, { checklist, ...input, by: { id: user.id, name: user.name }, source: "app", lang: user.lang, receive: issueReceiver(user) })));
  revalidatePath("/", "layout");
  redirect(`/checks/runs/${run.id}`);
}
