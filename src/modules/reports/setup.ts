/**
 * Demons platser och ärenden. Ligger för sig, utan något som bara går att köra i appen, så att
 * prisma/seed.ts kan använda det vid bygget.
 */
import type { Db } from "@/core/audit";
import type { DemoIds } from "@/core/demo";
import type { SubjectRef } from "../hooks";
import { newPlaceCode } from "@/core/places";
import { createReport } from "./report-write";

/**
 * Tre platser och sex ärenden: två nya, två som pågår (det ena en kundreklamation), ett som väntar på
 * kontroll och ett klart. `about` är det två av ärendena gäller i andra moduler, om demon har dem:
 * leverantören som plåten med fel mått kom från, och maskinen med det lösa skyddet.
 */
export async function demo(db: Db, { people, now }: DemoIds, about: { supplier?: SubjectRef | null; machine?: SubjectRef | null } = {}): Promise<void> {
  const place: Record<string, { id: string; name: string }> = {};
  for (const name of ["Verkstaden", "Lagret", "Kontoret"]) {
    const p = (await db.place.findFirst({ where: { name } })) ?? (await db.place.create({ data: { name, code: newPlaceCode() } }));
    place[name] = { id: p.id, name: p.name };
  }
  const ago = (days: number, hours = 0) => new Date(now.getTime() - days * 86_400_000 - hours * 3_600_000);
  const add = (text: string, where: string | null, days: number, extra: { reporterName?: string; source?: "qr" | "app"; subject?: SubjectRef | null } = {}) =>
    createReport(db, { text, place: where ? place[where]! : null, createdAt: ago(days, 3), reporterName: extra.reporterName ?? "", source: extra.source ?? "qr", photos: [], subject: extra.subject });

  const done = await add("Olja på golvet vid pelarborren. Någon kan halka.", "Verkstaden", 20, { reporterName: "Johan Berg" });
  await db.report.update({
    where: { id: done.id },
    data: {
      status: "DONE", responsibleId: people.staff, cause: "Läckande slang på kylvätskan.", fix: "Slangen är bytt och golvet avtorkat.",
      fixedById: people.staff, fixedAt: ago(18), verifyNote: "Torrt efter en vecka.", closedById: people.admin, closedAt: ago(11),
    },
  });
  const verify = await add("Fel mått på en levererad plåt, 2 mm för kort.", "Lagret", 9, { source: "app", reporterName: "Lena Holm", subject: about.supplier });
  await db.report.update({
    where: { id: verify.id },
    data: { status: "VERIFY", responsibleId: people.admin, cause: "Ritningen som skickades till leverantören var en äldre version.", fix: "Ny plåt beställd med rätt ritning. Den gamla ritningen är borttagen ur mappen.", fixedById: people.admin, fixedAt: ago(2) },
  });
  const ongoing = await add("Nödutgången på baksidan är blockerad av pallar.", "Lagret", 4);
  await db.report.update({ where: { id: ongoing.id }, data: { status: "ONGOING", responsibleId: people.safety } });
  const complaint = await createReport(db, {
    text: "Kunden fick 40 fästen i stället för 50 i leveransen.", kind: "complaint", customer: "Nordbygg AB", orderNo: "4512",
    place: null, createdAt: ago(3, 5), reporterName: "Anna Ek", source: "app", photos: [],
  });
  await db.report.update({ where: { id: complaint.id }, data: { status: "ONGOING", responsibleId: people.admin } });
  await add("Skyddet på bandsågen sitter löst.", "Verkstaden", 1, { reporterName: "Johan Berg", subject: about.machine });
  await add("Lysröret över packbordet blinkar.", "Lagret", 0);
}
