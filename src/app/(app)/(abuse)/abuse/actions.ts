"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asUser } from "@/core/audit";
import { todayIso } from "@/core/dates";
import { formObject } from "@/core/form";
import { prisma } from "@/core/db";
import { withRetry } from "@/core/retry";
import { withUnit } from "@/core/scope";
import { abuseContent } from "@/modules/abuse/content-for";
import { messages } from "@/modules/abuse/messages";
import type { ReportState } from "@/modules/abuse/report-form";
import { firstError, followUpSchema, handleSchema, investigateSchema, partSchema, principalSchema, reportSchema } from "@/modules/abuse/rules";
import { adoptPlan, createCase, escalateCase, followUpCase, handleCase, notifyPrincipal, removeCase, reopenPlan, saveInvestigation, savePlanPart } from "@/modules/abuse/write";
import { requireModule } from "@/modules/guard";

export type FormState = { error: string | null; done?: number };

const key = (id: string) => String(id).slice(0, 40);

function refresh() {
  // Ärendena och planen syns också på översikten, i menyn, i Året, i guiden och i kravlistorna.
  revalidatePath("/", "layout");
}

/** Rapporterar en händelse i appen: alla som kan skriva. Platsen måste finnas på enheten. */
export async function reportCase(_prev: ReportState, form: FormData): Promise<ReportState> {
  const user = await requireModule("abuse", { write: true });
  const m = messages[user.lang];
  const parsed = reportSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const { placeId, ...input } = parsed.data;
  const place = placeId ? await withUnit(user.unitId, () => prisma.place.findFirst({ where: { id: placeId, active: true }, select: { id: true, name: true } })) : null;
  const made = await withRetry(() => asUser(user, (db) => createCase(db, { ...input, place, by: { id: user.id, name: user.name }, source: "app" })));
  refresh();
  return { done: { must: made.must, number: made.number } };
}

/** Den ansvariga bedömer att händelsen ska utredas. */
export async function escalate(id: string): Promise<void> {
  const user = await requireModule("abuse", { admin: true });
  await asUser(user, (db) => escalateCase(db, key(id)));
  refresh();
}

/** En händelse som togs om hand i vardagen avslutas. Bara den ansvariga. */
export async function handle(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("abuse", { admin: true });
  const m = messages[user.lang];
  const parsed = handleSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  if ((await asUser(user, (db) => handleCase(db, user, key(id), parsed.data.handled))) === "gone") return { error: m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

export async function principal(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("abuse", { admin: true });
  const m = messages[user.lang];
  const parsed = principalSchema(todayIso()).safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  if ((await asUser(user, (db) => notifyPrincipal(db, key(id), parsed.data.day))) === "gone") return { error: m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

export async function investigate(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("abuse", { admin: true });
  const m = messages[user.lang];
  const parsed = investigateSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  if ((await asUser(user, (db) => saveInvestigation(db, key(id), parsed.data, user.lang))) === "gone") return { error: m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

export async function followUp(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("abuse", { admin: true });
  const m = messages[user.lang];
  const parsed = followUpSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  if ((await asUser(user, (db) => followUpCase(db, user, key(id), parsed.data.followUp))) === "gone") return { error: m.errNotFound };
  refresh();
  return { error: null, done: Date.now() };
}

/** Tar bort ett ärende som lagts in fel. Bara den ansvariga. */
export async function deleteCase(id: string): Promise<void> {
  const user = await requireModule("abuse", { admin: true });
  await asUser(user, (db) => removeCase(db, key(id)));
  refresh();
  redirect("/abuse");
}

/** Sparar en del av planen. Bara den ansvariga. */
export async function savePart(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("abuse", { admin: true });
  const m = messages[user.lang];
  const parsed = partSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const res = await asUser(user, (db) => savePlanPart(db, abuseContent(user.pack).plan, parsed.data));
  if (res !== "ok") return { error: res === "locked" ? m.errLocked : m.errPartUnknown };
  refresh();
  return { error: null, done: Date.now() };
}

export async function adopt(): Promise<string | null> {
  const user = await requireModule("abuse", { admin: true });
  const res = await asUser(user, (db) => adoptPlan(db, user, abuseContent(user.pack).plan));
  refresh();
  return res === "parts" ? messages[user.lang].errNotAllParts : null;
}

export async function reopen(): Promise<void> {
  const user = await requireModule("abuse", { admin: true });
  await asUser(user, (db) => reopenPlan(db));
  refresh();
}
