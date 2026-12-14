/**
 * Demons checklistor. Ligger för sig, utan något som bara går att köra i appen, så att prisma/seed.ts kan
 * använda det vid bygget.
 */
import type { Db } from "@/core/audit";
import { fromIso, todayIso } from "@/core/dates";
import type { DemoIds } from "@/core/demo";
import { newPlaceCode } from "@/core/places";
import type { Result } from "./rules";

/**
 * Tre checklistor: en som ska göras snart (via QR-koden i lagret), och två planerade, med ett protokoll
 * där allt var OK. Ingen är försenad och ingen brist är inlagd, så att demons översikt och
 * handlingsplan ser likadana ut oavsett vilka moduler som är på.
 */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  const today = todayIso(now);
  const shift = (days: number) => fromIso(new Date(fromIso(today).getTime() + days * 86_400_000).toISOString().slice(0, 10));
  const place = async (name: string) => (await db.place.findFirst({ where: { name } })) ?? (await db.place.create({ data: { name, code: newPlaceCode() } }));
  const lagret = await place("Lagret");
  const verkstaden = await place("Verkstaden");
  const trucks = ["Gafflarna är hela och utan sprickor", "Bromsen fungerar", "Signalhorn och belysning fungerar", "Inget läckage av olja eller batterisyra", "Laddplatsen är fri och städad"];
  const truck = await db.checklist.create({
    data: { name: "Veckokontroll av truckarna", note: "Görs innan första körningen på måndagen.", items: trucks, interval: "w1", nextAt: shift(2), ownerId: people.staff, placeId: lagret.id, viaQr: true },
  });
  await db.checkRun.create({
    data: {
      checklistId: truck.id, checklistName: truck.name, doneAt: new Date(now.getTime() - 5 * 86_400_000), doneById: people.staff, source: "app", placeName: lagret.name,
      results: trucks.map((text): Result => ({ text, result: "ok", note: "" })),
    },
  });
  await db.checklist.create({
    data: {
      name: "Skyddsrond i verkstaden", note: "Gå hela varvet tillsammans med skyddsombudet.", interval: "m3", nextAt: shift(40), ownerId: people.safety, placeId: verkstaden.id,
      items: ["Gångar och utrymningsvägar är fria", "Maskinernas skydd sitter på plats", "Skyddsutrustning finns och används", "Kemikalier är märkta och förvaras rätt", "Belysningen är hel", "Första hjälpen-lådan är påfylld", "Brandsläckarna är på plats och plomberade"],
    },
  });
  await db.checklist.create({
    data: { name: "Kontroll av lyftredskap", interval: "m12", nextAt: shift(150), ownerId: people.admin, items: ["Stroppar och kättingar är hela", "Märkningen med maxlast går att läsa", "Krokarnas spärrar fungerar"] },
  });
}
