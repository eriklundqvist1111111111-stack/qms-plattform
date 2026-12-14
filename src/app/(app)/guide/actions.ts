"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { asUser } from "@/core/audit";
import { requireUser } from "@/core/auth";
import { ANSWERS } from "@/core/guide";
import { answerQuestion } from "@/core/guide-store";
import { getT } from "@/core/i18n/server";
import { guideAreas } from "@/packs/guide-for";

const Input = z.object({ key: z.string().min(3).max(80), value: z.enum(ANSWERS) });

/**
 * Sparar ett svar i guiden. Bara den ansvariga: ett Nej lägger en åtgärd i handlingsplanen.
 * Svarar med ett felmeddelande, eller null när det gick bra.
 */
export async function saveAnswer(key: string, value: string): Promise<string | null> {
  const user = await requireUser({ admin: true });
  const { m } = await getT();
  const parsed = Input.safeParse({ key, value });
  if (!parsed.success) return m.guide.saveFailed;
  // Frågan måste finnas i företagets paket och gälla för de moduler som är på.
  const saved = await asUser(user, (db) => answerQuestion(db, guideAreas(user), parsed.data.key, parsed.data.value, { userId: user.id, lang: user.lang, doneComment: m.guide.doneByYes }));
  if (!saved) return m.guide.saveFailed;
  revalidatePath("/guide", "layout");
  revalidatePath("/plan");
  revalidatePath("/overview");
  return null;
}
