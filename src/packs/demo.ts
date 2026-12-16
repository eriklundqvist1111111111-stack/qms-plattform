/** Demons svar i Kom igång-guiden. Körs av prisma/seed.ts, utanför appen. */
import type { Db } from "@/core/audit";
import type { DemoIds } from "@/core/demo";
import { general } from "./general/pack";
import { packOf } from "./registry";

/** Demon hör till paketet Allmänt företag. */
export const DEMO_PACK = general.key;

/**
 * De tre första områdena är besvarade med Ja, resten är kvar att göra: guiden visas halvvägs, och
 * handlingsplanen får inga nya åtgärder (testerna räknar med dem som finns). Svaren läggs in i ett enda
 * anrop: ett Ja ger ingen åtgärd, och demon är alltid ny när den fylls.
 */
export async function seedDemoGuide(db: Db, { people }: DemoIds, pack: string = DEMO_PACK): Promise<void> {
  const keys = packOf(pack).guide.slice(0, 3).flatMap((area) => area.questions.map((q) => q.key));
  await db.guideAnswer.createMany({ data: keys.map((questionKey) => ({ questionKey, value: "YES" as const, answeredById: people.admin })) });
}
