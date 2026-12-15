/**
 * Demons krisplan. Ligger för sig, utan något som bara går att köra i appen, så att prisma/seed.ts kan
 * använda det vid bygget.
 */
import type { Db } from "@/core/audit";
import type { DemoIds } from "@/core/demo";

/**
 * Verkstadens krisplan: tre påhittade nummer (ur Post- och telestyrelsens serier för påhittade nummer), en
 * egen rutin för brand, och fastställd för två månader sedan. Inget är försenat, och inga åtgärder läggs in.
 */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  await db.crisisContact.createMany({
    data: [
      { label: "Anna Ek, ansvarig", phone: "070-174 06 12", sort: 0 },
      { label: "Fastighetsjouren", phone: "031-390 06 40", sort: 1 },
      { label: "Företagshälsovården", phone: "031-390 06 55", sort: 2 },
    ],
  });
  await db.crisisRoutine.create({
    data: {
      key: "brand",
      steps: [
        "Rädda: hjälp alla som är i fara att komma ut. Stäng dörrar och portar efter er.",
        "Varna: ropa \"Det brinner\" och tryck på larmknappen vid porten.",
        "Larma: ring 112. Säg Industrivägen 4 och om alla är ute.",
        "Stäng av svetsen och gasen om det går utan risk. Släck bara om elden är liten.",
        "Gå till återsamlingsplatsen vid flaggstången och räkna in alla. Gå aldrig in igen.",
        "Möt räddningstjänsten och berätta om någon saknas, och var gasflaskorna står. Ring Anna.",
      ].join("\n"),
    },
  });
  await db.crisisPlan.create({ data: { adoptedAt: new Date(now.getTime() - 60 * 86_400_000), adoptedById: people.admin, adoptedByName: "Anna Ek" } });
}
