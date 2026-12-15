"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { asUser } from "@/core/audit";
import { fmt } from "@/core/i18n";
import { requireModule } from "@/modules/guard";
import { riskAreas } from "@/modules/risks/areas";
import { messages } from "@/modules/risks/messages";
import { firstError, ownTitleSchema, riskSchema } from "@/modules/risks/rules";
import { completeReview, deleteOwnRisk, openRiskAction, saveRisk, type Target } from "@/modules/risks/write";

/** Fälten från formuläret, som text. Reglerna i `riskSchema` avgör vad som gäller. */
export type RiskFields = { answer: string; probability?: string; consequence?: string; note?: string; addAction?: string; actionTitle?: string; responsibleId?: string; dueDate?: string };

const Id = z.string().min(1).max(40);
const TargetSchema = z.union([z.object({ questionKey: z.string().min(3).max(80) }).strict(), z.object({ riskId: Id }).strict()]);

function refresh() {
  // Bedömningen syns i modulen, i handlingsplanen, på översikten, i Året och i guiden.
  revalidatePath("/", "layout");
}

/** Sparar bedömningen av en fråga eller en egen risk. Svarar med ett felmeddelande, eller null när det gick bra. */
async function save(target: Target, fields: RiskFields): Promise<string | null> {
  const user = await requireModule("risks", { write: true });
  const m = messages[user.lang];
  // En fråga måste finnas i företagets paket.
  if ("questionKey" in target && !riskAreas(user.pack).some((a) => a.questions.some((q) => q.key === target.questionKey))) return m.errUnknown;
  const error = await asUser(user, async (db) => {
    const existing = "questionKey" in target ? await db.risk.findFirst({ where: { questionKey: target.questionKey }, select: { id: true } }) : "riskId" in target ? await db.risk.findFirst({ where: { id: target.riskId, questionKey: null }, select: { id: true } }) : null;
    if ("riskId" in target && !existing) return m.errGone;
    const parsed = riskSchema(existing ? !!(await openRiskAction(db, existing.id)) : false).safeParse(fields);
    if (!parsed.success) return firstError(parsed.error, m);
    const saved = await saveRisk(db, user, target, parsed.data);
    return saved === "gone" ? m.errGone : saved === "responsible" ? m.errResponsible : null;
  });
  if (!error) refresh();
  return error;
}

export async function answerRisk(target: { questionKey: string } | { riskId: string }, fields: RiskFields): Promise<string | null> {
  const parsed = TargetSchema.safeParse(target);
  if (!parsed.success) return messages[(await requireModule("risks", { write: true })).lang].errUnknown;
  return save(parsed.data, fields);
}

/** En egen risk, som inte finns bland frågorna. Alltid ett Nej, med sannolikhet och konsekvens. */
export async function addOwnRisk(title: string, fields: RiskFields): Promise<string | null> {
  const user = await requireModule("risks", { write: true });
  const t = ownTitleSchema.safeParse(title);
  if (!t.success) return firstError(t.error, messages[user.lang]);
  return save({ title: t.data }, { ...fields, answer: "NO" });
}

/** Tar bort en egen risk. Bara den ansvariga. */
export async function removeOwnRisk(id: string): Promise<void> {
  const user = await requireModule("risks", { admin: true });
  if (!Id.safeParse(id).success) return;
  await asUser(user, (db) => deleteOwnRisk(db, id));
  refresh();
}

export type ReviewState = { error: string | null; done?: number };

/** Riskbedömningen är genomgången. Bara den ansvariga, och först när alla frågor är besvarade. */
export async function finishReview(_prev: ReviewState, form: FormData): Promise<ReviewState> {
  const user = await requireModule("risks", { admin: true });
  const m = messages[user.lang];
  const note = String(form.get("note") ?? "").trim().slice(0, 1000);
  const keys = riskAreas(user.pack).flatMap((a) => a.questions.map((q) => q.key));
  const result = await asUser(user, (db) => completeReview(db, user, keys, note));
  if ("missing" in result) return { error: fmt(m.errNotAll, { n: result.missing }) };
  refresh();
  return { error: null, done: Date.now() };
}
