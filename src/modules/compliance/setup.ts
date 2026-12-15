/**
 * Demons egna bedömningar i kravlistorna och en gjord ledningens genomgång. Ligger för sig, utan något som bara går att köra i appen, så att
 * prisma/seed.ts kan använda det vid bygget.
 */
import type { Prisma } from "@prisma/client";
import type { Db } from "@/core/audit";
import { fromIso, todayIso } from "@/core/dates";
import type { DemoIds } from "@/core/demo";
import { DEFAULT_CONTENT } from "./defaults";
import type { ReviewPoint } from "./review";

/**
 * Demoföretaget arbetar mot ISO 9001, och har valt den listan. Tre egna bedömningar i listan för
 * arbetsmiljöarbetet och sex i ISO-listan: det mesta är på väg, ett krav gäller inte och ett är en brist.
 * Inga åtgärder läggs in: testerna räknar handlingsplanens rader.
 */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);
  const by = { judgedById: people.admin, judgedByName: "Anna Ek" };
  await db.requirementJudgement.createMany({
    data: [
      { listKey: "sam", reqKey: "sam.foretagshalsovard", status: "ok", note: "Avtal med Norrlands Företagshälsa. Avtalet finns i pärmen Avtal på kontoret.", judgedAt: ago(40), ...by },
      { listKey: "sam", reqKey: "sam.medverkan", status: "ok", note: "Arbetsmiljön är en stående punkt på månadsmötet. Protokollen finns i mappen Möten.", judgedAt: ago(40), ...by },
      { listKey: "sam", reqKey: "sam.instruktioner", status: "review", note: "Instruktionen för svetsning är skriven. Den för arbete på höjd saknas.", judgedAt: ago(12), ...by },
      { listKey: "iso9001", reqKey: "iso9001.omfattning", status: "ok", note: "Tillverkning och montering av plåtdetaljer i verkstaden. Står i verksamhetshandboken, avsnitt 1.", judgedAt: ago(25), ...by },
      { listKey: "iso9001", reqKey: "iso9001.policy", status: "ok", note: "Kvalitetspolicyn finns i dokumentregistret och sitter på anslagstavlan.", judgedAt: ago(25), ...by },
      { listKey: "iso9001", reqKey: "iso9001.roller", status: "ok", note: "Organisationsschemat i verksamhetshandboken, avsnitt 3.", judgedAt: ago(25), ...by },
      { listKey: "iso9001", reqKey: "iso9001.utveckling", status: "na", note: "Vi tillverkar efter kundens ritningar och utvecklar inga egna produkter.", judgedAt: ago(25), ...by },
      { listKey: "iso9001", reqKey: "iso9001.mal", status: "review", note: "Målen för leveranser i tid finns. Mål för reklamationer saknas.", judgedAt: ago(10), ...by },
      { listKey: "iso9001", reqKey: "iso9001.internrevision", status: "missing", note: "Ingen internrevision är gjord än. Planeras till våren.", judgedAt: ago(10), ...by },
    ],
  });
  await db.complianceSettings.create({ data: { lists: ["sam", "iso9001"] } });

  // Ledningens genomgång gjordes för knappt ett år sedan: nästa är om en dryg månad. Besluten är bara text,
  // utan åtgärder i handlingsplanen (testerna räknar dess rader).
  const said: Record<string, { figures?: string[]; note: string; decisions?: string[] }> = {
    forra: { note: "Första genomgången i appen. Besluten från året innan är genomförda." },
    kunder: { figures: ["Avvikelser: Kundreklamationer det senaste året: 2. Alla är omhändertagna."], note: "Två reklamationer, båda om fel antal i leveransen. Packlistan kontrolleras nu av två personer." },
    mal: { note: "Leveranser i tid: 94 procent. Målet var 95, och det står kvar.", decisions: ["Sätt ett mål för antalet reklamationer"] },
    avvikelser: { figures: ["Avvikelser: Ärenden det senaste året: 9. Alla nya är omhändertagna."], note: "Flest ärenden om ordning i lagret. Truckgångarna är uppmärkta sedan i höstas." },
    resurser: { figures: ["Kompetens: Alla kurser och intyg gäller."], note: "En ny montör anställs till hösten.", decisions: ["Planera introduktionen för den nya montören"] },
    forbattringar: { note: "Kalibreringen samlas hos en leverantör, så att allt görs vid samma tillfälle." },
  };
  const points: ReviewPoint[] = DEFAULT_CONTENT.review.map((p) => ({ key: p.key, title: p.title.sv, figures: said[p.key]?.figures ?? [], note: said[p.key]?.note ?? "", decisions: (said[p.key]?.decisions ?? []).map((title) => ({ title })) }));
  await db.managementReview.create({
    data: {
      heldAt: fromIso(todayIso(ago(320))), attendees: "Anna Ek, vd, Johan Berg, verkstadschef, och Lena Holm, skyddsombud.",
      conclusion: "Arbetssättet fungerar, och resurserna räcker med en ny montör till hösten.", doneById: people.admin, doneByName: "Anna Ek", points: points as unknown as Prisma.InputJsonValue,
    },
  });
}
