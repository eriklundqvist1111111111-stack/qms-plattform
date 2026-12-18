/**
 * Demons loggar. Ligger för sig, utan något som bara går att köra i appen, så att prisma/seed.ts kan
 * använda det vid bygget.
 */
import { todayIso } from "@/core/dates";
import { dayStart } from "@/core/format";
import type { Db } from "@/core/audit";
import type { DemoIds } from "@/core/demo";
import { withinLimits } from "./rules";

/**
 * Tre mätpunkter i verkstaden, alla mätta i tid och inom gränserna i dag, så att demons översikt är som
 * förut. Två loggas via QR-koden i Lagret. I historiken finns ett värde utanför gränsen, som rättades till.
 * Inga åtgärder läggs in: testerna räknar handlingsplanens rader.
 */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  const lagret = await db.place.findFirst({ where: { name: "Lagret" }, select: { id: true } });
  // Dagarna räknas i svensk tid, som appen gör när den avgör om något är mätt i dag. Räknat i UTC hamnade
  // dagens värde på gårdagen den första timmen efter midnatt, och då stod allt som Dags att mäta.
  const today = dayStart(todayIso(now)).getTime();
  const ago = (days: number, hour: number) => {
    const d = new Date(today - days * 86_400_000 + hour * 3_600_000 + 600_000);
    // Dagens värde får inte hamna i framtiden.
    return d > now ? now : d;
  };
  const points = [
    { name: "Temperatur i lagret", kind: "temperatur", measure: "°C", min: 10, max: 25, every: "daily", placeId: lagret?.id ?? null, days: 14, step: 1, values: [17.5, 18, 17, 16.5, 18, 19, 18.5, 17.5, 18, 17, 16, 17.5, 18, 18.5] },
    { name: "Luftfuktighet i lagret", kind: "luftfuktighet", measure: "%", min: null, max: 60, every: "weekly", placeId: lagret?.id ?? null, days: 5, step: 7, values: [48, 52, 64, 55, 50] },
    { name: "Tryckluft, kompressorn", kind: "tryck", measure: "bar", min: 6, max: 8, every: "weekly", placeId: null, days: 4, step: 7, values: [7.2, 7, 7.1, 7.3] },
  ];
  for (const p of points) {
    const point = await db.logPoint.create({ data: { name: p.name, kind: p.kind, measure: p.measure, min: p.min, max: p.max, every: p.every, placeId: p.placeId }, select: { id: true } });
    await db.logReading.createMany({
      data: p.values.map((value, i) => {
        const ok = withinLimits(value, p);
        // Det sista värdet är från i dag, de andra från dagarna eller veckorna före.
        return {
          pointId: point.id, pointName: p.name, value, measure: p.measure, min: p.min, max: p.max, ok,
          handled: ok ? "" : "Rättade till det direkt", note: ok ? "" : "Porten hade stått öppen i regnet. Avfuktaren startad.",
          doneById: i % 2 ? people.staff : people.safety, doneByName: i % 2 ? "Johan Berg" : "Lena Holm", source: p.placeId && i % 3 === 0 ? "qr" : "app",
          measuredAt: ago((p.values.length - 1 - i) * p.step, 8),
        };
      }),
    });
  }
}
