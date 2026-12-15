/**
 * Demons riskbedömning. Ligger för sig, utan något som bara går att köra i appen, så att prisma/seed.ts kan
 * använda det vid bygget.
 */
import type { Db } from "@/core/audit";
import type { DemoIds } from "@/core/demo";
import { general } from "@/packs/general/pack";
import { countLevels } from "./rules";

/** Det som är en risk i demon: sannolikhet, konsekvens och vad den består i. Ingen är hög. */
const DEMO_RISKS: Record<string, [number, number, string]> = {
  "lokaler.buller": [2, 2, "Kapen och tryckluften hörs i hela verkstaden."],
  "belastning.lyft": [2, 1, "Plåtar över 25 kg lyfts ibland för hand."],
  "arbetet.mangd": [1, 2, "Mycket övertid före semestern."],
};
/** Det som inte gäller i demon. */
const DEMO_NA = new Set(["ensam.pengar"]);

/**
 * Hela bedömningen är besvarad och genomgången för två månader sedan: tre risker och en egen, ingen hög.
 * Inga åtgärder läggs in och inget är försenat, så att demons översikt och handlingsplan är som förut.
 * Raderna läggs in med ett anrop per tabell (bygget körs mot en databas långt bort).
 */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  const questions = (general.content.risks?.areas ?? []).flatMap((a) => a.questions);
  const rows = questions.map((q) => {
    const risk = DEMO_RISKS[q.key];
    return risk
      ? { questionKey: q.key, answer: "NO" as const, probability: risk[0], consequence: risk[1], note: risk[2], answeredById: people.safety }
      : { questionKey: q.key, answer: DEMO_NA.has(q.key) ? ("NA" as const) : ("YES" as const), probability: null, consequence: null, note: "", answeredById: people.safety };
  });
  const own = { title: "Klämrisk vid kantpressen", answer: "NO" as const, probability: 1, consequence: 3, note: "Ljusridån är provad, men pressen används av flera.", answeredById: people.admin };
  await db.risk.createMany({ data: [...rows, own] });
  const n = countLevels([...rows, own]);
  await db.riskReview.create({ data: { doneAt: new Date(now.getTime() - 60 * 86_400_000), doneById: people.admin, doneByName: "Anna Ek", note: "Genomgången med skyddsombudet.", high: n.HIGH, medium: n.MEDIUM, low: n.LOW } });
}
