"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asUser } from "@/core/audit";
import { formObject } from "@/core/form";
import { requirements } from "@/modules/compliance/content";
import { complianceContent, findList } from "@/modules/compliance/content-for";
import { messages } from "@/modules/compliance/messages";
import { firstError, judgeSchema } from "@/modules/compliance/rules";
import { addToPlan, removeJudgement, saveJudgement, saveLists } from "@/modules/compliance/write";
import { requireModule } from "@/modules/guard";

export type FormState = { error: string | null; done?: number };

function refresh() {
  revalidatePath("/", "layout");
}

/** Vilka kravlistor företaget använder. Bara den ansvariga. Nycklar som inte finns räknas inte. */
export async function chooseLists(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("compliance", { admin: true });
  const chosen = form.getAll("lists").filter((v): v is string => typeof v === "string");
  await asUser(user, (db) => saveLists(db, complianceContent(user.pack).lists, chosen));
  refresh();
  return { error: null, done: Date.now() };
}

/** Listan och kravet bakom nycklarna, i företagets egna listor. Nycklarna kommer från webbläsaren och kontrolleras här. */
function target(pack: string, listKey: string, reqKey: string) {
  const list = findList(pack, String(listKey).slice(0, 40));
  const req = list && requirements(list).find((r) => r.key === String(reqKey).slice(0, 80));
  return list && req ? { list, req } : null;
}

/** Företagets egen bedömning av ett krav. Bara den ansvariga. */
export async function judge(listKey: string, reqKey: string, _prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireModule("compliance", { admin: true });
  const m = messages[user.lang];
  const hit = target(user.pack, listKey, reqKey);
  if (!hit) return { error: m.errNotFound };
  const parsed = judgeSchema.safeParse(formObject(form));
  if (!parsed.success) return { error: firstError(parsed.error, m) };
  await asUser(user, (db) => saveJudgement(db, user, hit.list.key, hit.req.key, parsed.data));
  refresh();
  return { error: null, done: Date.now() };
}

/** Tar bort den egna bedömningen: då gäller appens underlag. */
export async function clearJudgement(listKey: string, reqKey: string): Promise<void> {
  const user = await requireModule("compliance", { admin: true });
  const hit = target(user.pack, listKey, reqKey);
  if (!hit) return;
  await asUser(user, (db) => removeJudgement(db, hit.list.key, hit.req.key));
  refresh();
}

/** Lägger kravet i handlingsplanen och går dit. Bara den ansvariga. */
export async function planRequirement(listKey: string, reqKey: string): Promise<void> {
  const user = await requireModule("compliance", { admin: true });
  const hit = target(user.pack, listKey, reqKey);
  if (!hit) return;
  const id = await asUser(user, async (db) => {
    const own = await db.requirementJudgement.findFirst({ where: { listKey: hit.list.key, reqKey: hit.req.key }, select: { note: true } });
    return addToPlan(db, user, hit.list, hit.req, own?.note ?? "");
  });
  refresh();
  redirect(`/plan#a-${id}`);
}
