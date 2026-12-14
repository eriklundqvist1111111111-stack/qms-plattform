/** Demons svar i Kom igång-guiden. Körs av prisma/seed.ts, utanför appen. */
import type { Db } from "@/core/audit";
import type { DemoIds } from "@/core/demo";
import { answerQuestion } from "@/core/guide-store";
import { general } from "./general/pack";

/** Demon hör till paketet Allmänt företag. */
export const DEMO_PACK = general.key;

/**
 * De tre första områdena är besvarade med Ja, resten är kvar att göra: guiden visas halvvägs, och
 * handlingsplanen får inga nya åtgärder (testerna räknar med dem som finns).
 */
export async function seedDemoGuide(db: Db, { people, now }: DemoIds): Promise<void> {
  for (const area of general.guide.slice(0, 3)) {
    for (const q of area.questions) await answerQuestion(db, general.guide, q.key, "YES", { userId: people.admin, lang: "sv", doneComment: "" }, now);
  }
}
