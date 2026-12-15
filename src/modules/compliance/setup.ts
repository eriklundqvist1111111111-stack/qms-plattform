/**
 * Demons egna bedömningar i kravlistorna. Ligger för sig, utan något som bara går att köra i appen, så att
 * prisma/seed.ts kan använda det vid bygget.
 */
import type { Db } from "@/core/audit";
import type { DemoIds } from "@/core/demo";

/**
 * Tre egna bedömningar i listan för arbetsmiljöarbetet: en i ordning, en som inte gäller och en att se
 * över. Inga åtgärder läggs in: testerna räknar handlingsplanens rader.
 */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);
  const by = { judgedById: people.admin, judgedByName: "Anna Ek" };
  await db.requirementJudgement.createMany({
    data: [
      { listKey: "sam", reqKey: "sam.foretagshalsovard", status: "ok", note: "Avtal med Norrlands Företagshälsa. Avtalet finns i pärmen Avtal på kontoret.", judgedAt: ago(40), ...by },
      { listKey: "sam", reqKey: "sam.medverkan", status: "ok", note: "Arbetsmiljön är en stående punkt på månadsmötet. Protokollen finns i mappen Möten.", judgedAt: ago(40), ...by },
      { listKey: "sam", reqKey: "sam.instruktioner", status: "review", note: "Instruktionen för svetsning är skriven. Den för arbete på höjd saknas.", judgedAt: ago(12), ...by },
    ],
  });
}
