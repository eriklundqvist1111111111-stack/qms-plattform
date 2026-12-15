/**
 * Demons arbetsmiljö. Ligger för sig, utan något som bara går att köra i appen, så att prisma/seed.ts kan
 * använda det vid bygget.
 */
import type { Prisma } from "@prisma/client";
import type { Db } from "@/core/audit";
import { toIso } from "@/core/dates";
import type { DemoIds } from "@/core/demo";
import { DEFAULT_CONTENT } from "./defaults";
import type { ReviewResult } from "./rules";

/**
 * Allt är på plats och inget är försenat: policyn är fastställd, en fördelning är kvitterad, skyddsombudet
 * är ifyllt och årets uppföljning är gjord utan brister. Inga åtgärder läggs in, så att demons översikt
 * och handlingsplan är som förut.
 */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);
  const c = DEFAULT_CONTENT;
  await db.workPolicy.create({ data: { content: Object.fromEntries(c.policy.map((p) => [p.key, p.template.sv])), doneParts: c.policy.map((p) => p.key), adoptedAt: ago(90), adoptedById: people.admin, adoptedByName: "Anna Ek" } });
  await db.safetyRep.create({ data: { kind: "own", name: "Lena Holm", contact: "" } });
  await db.taskAssignment.create({
    data: {
      assigneeId: people.staff, assigneeName: "Johan Berg", assigneeRole: "Verkstadschef", assignedBy: "Anna Ek, vd", area: "Verkstaden och lagret",
      tasks: ["ronder", "handelser", "introduktion"], otherTasks: "", validFrom: new Date(`${toIso(ago(200))}T00:00:00Z`), acknowledgedAt: ago(198),
    },
  });
  const results: ReviewResult[] = c.review.map((p) => ({ key: p.key, text: p.text.sv, result: "ok", note: "" }));
  await db.annualReview.create({ data: { doneAt: ago(120), doneById: people.admin, doneByName: "Anna Ek", note: "Genomgången med skyddsombudet.", results: results as unknown as Prisma.InputJsonValue } });
}
