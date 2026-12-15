/**
 * Demons leverantörer. Ligger för sig, utan något som bara går att köra i appen, så att prisma/seed.ts kan
 * använda det vid bygget.
 */
import type { Db } from "@/core/audit";
import { addMonths, fromIso, toIso, todayIso } from "@/core/dates";
import type { DemoIds } from "@/core/demo";

/** Leverantören som en av demons avvikelser gäller (src/modules/demo.ts). */
export const DEMO_SUPPLIER = "Stålgrossisten Norr AB";

const addDays = (iso: string, n: number) => toIso(new Date(fromIso(iso).getTime() + n * 86_400_000));

/**
 * Fyra leverantörer: två viktiga som är bedömda (den ena med en anmärkning), och två övriga. Inget har gått
 * ut och ingen bedömning är försenad (då skulle demons översikt ändras), men ett certifikat går ut snart.
 * Inga åtgärder läggs in: testerna räknar handlingsplanens rader. Raderna läggs in med ett anrop per
 * tabell (bygget körs mot en databas långt bort).
 */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  const today = todayIso(now);
  await db.supplier.createMany({
    data: [
      { name: DEMO_SUPPLIER, supplies: "Stål och plåt", contact: "Per Lund", phone: "090-555 01 20", email: "order@stalgrossisten.invalid", critical: true, ownerId: people.admin },
      { name: "Ytbehandling i Umeå AB", supplies: "Lackering och pulverlack", contact: "Sara Nyberg", critical: true, ownerId: people.staff },
      { name: "Verktygsbolaget", supplies: "Verktyg och förbrukning" },
      { name: "Städservice Nord", supplies: "Städning av kontor och personalrum", note: "Kommer tisdagar och fredagar." },
    ],
  });
  const id = Object.fromEntries((await db.supplier.findMany({ select: { id: true, name: true } })).map((s) => [s.name, s.id]));
  const cert = (supplier: string, name: string, expiresAt: string | null, location = "") => ({ supplierId: id[supplier]!, supplierName: supplier, name, expiresAt: expiresAt ? fromIso(expiresAt) : null, location });
  await db.supplierCert.createMany({
    data: [
      cert(DEMO_SUPPLIER, "ISO 9001-certifikat", addMonths(today, 14), "Mappen Leverantörer på servern"),
      cert(DEMO_SUPPLIER, "Avtal", null, "Pärmen Avtal på kontoret"),
      // Går ut om tre veckor: visas som Går ut snart.
      cert("Ytbehandling i Umeå AB", "ISO 9001-certifikat", addDays(today, 21), "Mappen Leverantörer på servern"),
      cert("Städservice Nord", "Ansvarsförsäkring", addMonths(today, 7)),
    ],
  });
  const review = (supplier: string, monthsAgo: number, verdict: string, checks: string[], comment: string, by: { id: string; name: string }) => ({
    supplierId: id[supplier]!, supplierName: supplier, reviewedAt: fromIso(addMonths(today, -monthsAgo)), verdict, checks, comment, doneById: by.id, doneByName: by.name,
  });
  const anna = { id: people.admin, name: "Anna Ek" };
  await db.supplierReview.createMany({
    data: [
      review(DEMO_SUPPLIER, 17, "approved", ["kvalitet", "tid", "kontakt", "villkor", "intyg"], "", anna),
      review(DEMO_SUPPLIER, 5, "remarks", ["tid", "kontakt", "villkor", "intyg"], "Två leveranser med fel mått under året. De har lovat att kontrollmäta före leverans.", anna),
      review("Ytbehandling i Umeå AB", 8, "approved", ["kvalitet", "tid", "kontakt", "villkor", "intyg"], "", anna),
    ],
  });
}
