"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { asUser } from "@/core/audit";
import { formObject } from "@/core/form";
import { fmt } from "@/core/i18n";
import { requireModule } from "@/modules/guard";
import { workEnvContent } from "@/modules/workenv/content-for";
import { messages } from "@/modules/workenv/messages";
import { assignmentSchema, firstError, partSchema, readAnswers, repSchema } from "@/modules/workenv/rules";
import { acknowledgeAssignment, adoptPolicy, endAssignment, reopenPolicy, saveAssignment, savePolicyPart, saveRep, saveReview } from "@/modules/workenv/write";

export type FormState = { error: string | null; done?: number };

const Id = z.string().min(1).max(40);

function refresh() {
  // Modulen syns också på översikten, i Året och i guiden.
  revalidatePath("/", "layout");
}

/** Sparar en del av policyn. Alla som kan skriva får vara med; en fastställd policy måste öppnas först. */
export async function savePart(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("workenv", { write: true });
  const m = messages[user.lang];
  const parsed = partSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const result = await asUser(user, (db) => savePolicyPart(db, workEnvContent(user.pack).policy, parsed.data));
  if (result !== "ok") return { error: result === "locked" ? m.errLocked : m.errPartUnknown };
  refresh();
  return { error: null, done: Date.now() };
}

/** Fastställer policyn. Bara den ansvariga, och först när alla delar är klara. */
export async function adopt(_prev: FormState): Promise<FormState> {
  const user = await requireModule("workenv", { admin: true });
  const result = await asUser(user, (db) => adoptPolicy(db, user, workEnvContent(user.pack).policy));
  if (result !== "ok") return { error: messages[user.lang].errNotAllParts };
  refresh();
  return { error: null, done: Date.now() };
}

/** Öppnar en fastställd policy för ändring. Bara den ansvariga. */
export async function reopen(): Promise<void> {
  const user = await requireModule("workenv", { admin: true });
  await asUser(user, (db) => reopenPolicy(db));
  refresh();
}

/** Vem som är skyddsombud. Bara den ansvariga. */
export async function saveSafetyRep(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("workenv", { admin: true });
  const parsed = repSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, messages[user.lang]) };
  await asUser(user, (db) => saveRep(db, parsed.data));
  refresh();
  return { error: null, done: Date.now() };
}

/** En ny fördelning av uppgifter. Bara den ansvariga. */
export async function createAssignment(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("workenv", { admin: true });
  const m = messages[user.lang];
  const tasks = form.getAll("tasks").filter((v): v is string => typeof v === "string");
  const parsed = assignmentSchema(workEnvContent(user.pack).tasks.map((t) => t.key)).safeParse({ ...formObject(form), tasks });
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const result = await asUser(user, (db) => saveAssignment(db, parsed.data));
  if (result === "gone") return { error: m.errAssigneeGone };
  refresh();
  return { error: null, done: Date.now() };
}

/** Den som fick uppgifterna kvitterar dem. Spärren och frågan ser till att det bara går för ens egna. */
export async function acknowledge(id: string): Promise<void> {
  const user = await requireModule("workenv", { write: true });
  if (!Id.safeParse(id).success) return;
  await asUser(user, (db) => acknowledgeAssignment(db, user.id, id));
  refresh();
}

/** Fördelningen gäller inte längre. Bara den ansvariga. */
export async function end(id: string): Promise<void> {
  const user = await requireModule("workenv", { admin: true });
  if (!Id.safeParse(id).success) return;
  await asUser(user, (db) => endAssignment(db, id));
  refresh();
}

/** Den årliga uppföljningen. Bara den ansvariga. Punkterna kommer från modulens innehåll, inte från formuläret. */
export async function submitReview(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("workenv", { admin: true });
  const m = messages[user.lang];
  const points = workEnvContent(user.pack).review;
  const input = readAnswers(points, form, user.lang);
  if ("missing" in input) return { error: fmt(m.errMissing, { n: input.missing }) };
  const note = String(form.get("note") ?? "").trim().slice(0, 1000);
  const review = await asUser(user, (db) => saveReview(db, user, points, input.results, note));
  refresh();
  redirect(`/workenv/review/${review.id}`);
}
