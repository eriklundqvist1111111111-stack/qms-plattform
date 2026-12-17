/**
 * Demons ändringar. Ligger för sig, utan något som bara går att köra i appen, så att prisma/seed.ts kan
 * använda det vid bygget.
 */
import type { Db } from "@/core/audit";
import { addMonths, fromIso, todayIso } from "@/core/dates";
import type { DemoIds } from "@/core/demo";

/**
 * Två ändringar: en som är genomförd och följs upp om två månader, och en som avslogs. Ingen väntar på något
 * i dag (då skulle demons översikt ändras), och inga åtgärder läggs in: testerna räknar handlingsplanens
 * rader. Den som vill se flödet föreslår en egen ändring.
 */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  const today = todayIso(now);
  const no = { answer: "no", todo: "" };
  await db.change.createMany({
    data: [
      {
        number: 1, title: "Byte av städleverantör", what: "Städningen av kontor och personalrum går över till en ny leverantör.", why: "Avtalet går ut, och den nya har bättre tider.",
        plannedAt: fromIso(addMonths(today, -1)), stage: "followup", doneAt: fromIso(addMonths(today, -1)), doneByName: "Anna Ek", followUpAt: fromIso(addMonths(today, 2)), proposedById: people.staff, proposedByName: "Johan Berg", responsibleId: people.admin,
        assessment: { dokument: no, risker: no, utbildning: no, utrustning: no, omvarld: no }, riskNote: "Den nya leverantören får nycklar först när avtalet är påskrivet.",
        assessedByName: "Anna Ek", assessedAt: fromIso(addMonths(today, -2)), approvedById: people.admin, approvedByName: "Anna Ek", approvedAt: fromIso(addMonths(today, -2)),
      },
      {
        number: 2, title: "Nattskift i måleriet", what: "Måleriet körs i två skift under vintern.", why: "För att korta leveranstiden.",
        stage: "rejected", proposedById: people.staff, proposedByName: "Johan Berg",
        assessment: { dokument: no, risker: { answer: "yes", todo: "Riskbedöm ensamarbete på natten" }, utbildning: no, utrustning: no, omvarld: no },
        assessedByName: "Anna Ek", assessedAt: fromIso(addMonths(today, -3)), rejectedAt: fromIso(addMonths(today, -3)), rejectReason: "Ventilationen räcker inte för två skift. Tas upp igen efter ombyggnaden.",
      },
    ],
  });
  await db.changeCounter.create({ data: { last: 2 } });
}
