"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asUser } from "@/core/audit";
import { formObject } from "@/core/form";
import { checkSignature } from "@/core/sign";
import { changesContent } from "@/modules/changes/content-for";
import { messages } from "@/modules/changes/messages";
import { canDrive, doneSchema, firstError, followUpSchema, proposalSchema, readAssessment, rejectSchema, riskSchema } from "@/modules/changes/rules";
import { approveChange, assessChange, followUpChange, markDone, proposeChange, rejectChange, updateProposal } from "@/modules/changes/write";
import { requireModule } from "@/modules/guard";

export type FormState = { error: string | null; done?: number };

const key = (id: string) => String(id).slice(0, 40);

function refresh() {
  // Ändringarna syns också på översikten, i menyn och i handlingsplanen.
  revalidatePath("/", "layout");
}

/** Ett nytt förslag. Alla som arbetar i appen får föreslå. */
export async function createChange(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("changes", { write: true });
  const m = messages[user.lang];
  const parsed = proposalSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const res = await asUser(user, (db) => proposeChange(db, parsed.data, user));
  if (res === "user") return { error: m.errUserGone };
  refresh();
  redirect(`/changes/${res.id}`);
}

/** Ändrar förslaget: den som föreslog, eller en ansvarig. Ett bedömt förslag går då tillbaka till bedömning. */
export async function editChange(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("changes", { write: true });
  const m = messages[user.lang];
  const parsed = proposalSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const res = await asUser(user, async (db) => {
    const row = await db.change.findFirst({ where: { id: key(id) }, select: { proposedById: true } });
    if (!row || (row.proposedById !== user.id && user.role !== "ADMIN")) return "gone" as const;
    return updateProposal(db, key(id), parsed.data);
  });
  if (res !== "ok") return { error: res === "user" ? m.errUserGone : m.errStage };
  refresh();
  return { error: null, done: Date.now() };
}

/** Bedömningen: en ansvarig svarar på frågorna om vad som påverkas. Frågorna kommer från innehållet. */
export async function assess(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("changes", { admin: true });
  const m = messages[user.lang];
  const read = readAssessment(changesContent(user.pack).questions, (name) => String(form.get(name) ?? ""));
  if (!read.ok) return { error: m[read.error] };
  const risk = riskSchema.safeParse(formObject(form));
  if (!risk.success) return { error: m.errGeneric };
  if ((await asUser(user, (db) => assessChange(db, key(id), read.value, risk.data.riskNote, user))) !== "ok") return { error: m.errStage };
  refresh();
  return { error: null, done: Date.now() };
}

/** Godkännandet: en annan ansvarig än den som föreslog, med lösenordet som underskrift. */
export async function approve(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("changes", { admin: true });
  const m = messages[user.lang];
  const sign = await checkSignature(user, String(form.get("password") ?? ""));
  if (sign !== "ok") return { error: sign === "locked" ? m.errPasswordLocked : m.errPassword };
  const res = await asUser(user, (db) => approveChange(db, key(id), user, m));
  if (res !== "ok") return { error: res === "own" ? m.errOwn : m.errStage };
  refresh();
  return { error: null, done: Date.now() };
}

/** Avslår en bedömd ändring, med en orsak. */
export async function reject(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("changes", { admin: true });
  const m = messages[user.lang];
  const parsed = rejectSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const res = await asUser(user, (db) => rejectChange(db, key(id), parsed.data.reason, user));
  if (res !== "ok") return { error: res === "own" ? m.errOwn : m.errStage };
  refresh();
  return { error: null, done: Date.now() };
}

/** Den som håller i ändringen, eller en ansvarig. Svarar med användaren, eller null. */
async function driver(id: string) {
  const user = await requireModule("changes", { write: true });
  const ok = await asUser(user, async (db) => {
    const row = await db.change.findFirst({ where: { id: key(id) }, select: { responsibleId: true } });
    return !!row && canDrive({ id: user.id, isAdmin: user.role === "ADMIN", canWrite: true }, row);
  });
  return { user, ok, m: messages[user.lang] };
}

/** Ändringen är genomförd: allt i handlingsplanen är klart, och den får en dag för uppföljning. */
export async function finish(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, ok, m } = await driver(id);
  if (!ok) return { error: m.errStage };
  const parsed = doneSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  const res = await asUser(user, (db) => markDone(db, key(id), parsed.data.followUpAt, user));
  if (res !== "ok") return { error: res === "open-actions" ? m.errOpenActions : m.errStage };
  refresh();
  return { error: null, done: Date.now() };
}

/** Uppföljningen: blev det som tänkt? Ja stänger ändringen, Nej skickar den tillbaka till bedömning. */
export async function followUp(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const { user, ok, m } = await driver(id);
  if (!ok) return { error: m.errStage };
  const parsed = followUpSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  if ((await asUser(user, (db) => followUpChange(db, key(id), parsed.data.ok === "yes", parsed.data.note, user))) !== "ok") return { error: m.errStage };
  refresh();
  return { error: null, done: Date.now() };
}
