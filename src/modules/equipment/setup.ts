/**
 * Demons utrustning. Ligger för sig, utan något som bara går att köra i appen, så att prisma/seed.ts kan
 * använda det vid bygget.
 */
import type { Db } from "@/core/audit";
import { addMonths, fromIso, toIso, todayIso } from "@/core/dates";
import type { DemoIds } from "@/core/demo";
import { newPlaceCode } from "@/core/places";
import { label } from "./rules";

/** Utrustningen som en av demons avvikelser gäller (src/modules/demo.ts). */
export const DEMO_EQUIPMENT = { name: "Bandsåg", tag: "V-03" };

const addDays = (iso: string, n: number) => toIso(new Date(fromIso(iso).getTime() + n * 86_400_000));

/**
 * Fem utrustningar. Inget är spärrat och inget datum har passerat (då skulle demons översikt ändras), men
 * en kalibrering ska göras snart. Trucken står på Lagret, så att platsens QR-kod visar att den får användas.
 * Raderna läggs in med ett anrop per tabell (bygget körs mot en databas långt bort).
 */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  const today = todayIso(now);
  // Platsen finns kanske redan (avvikelsernas demo lägger också upp den): då används den.
  const lagret = (await db.place.findFirst({ where: { name: "Lagret" }, select: { id: true } })) ?? (await db.place.create({ data: { name: "Lagret", code: newPlaceCode() }, select: { id: true } }));
  await db.equipment.createMany({
    data: [
      { name: "Skjutmått digitalt", tag: "M-001", ownerId: people.staff, note: "0–150 mm. Ligger i mätskåpet.", maker: "Mätverktyg Nord", model: "MN-150 D", serial: "S-20417" },
      { name: "Mikrometer", tag: "M-002", ownerId: people.staff },
      { name: "Momentnyckel", tag: "M-007", ownerId: people.staff },
      { name: "Motviktstruck", tag: "T-01", ownerId: people.admin, placeId: lagret.id },
      { ...DEMO_EQUIPMENT, ownerId: people.safety },
    ],
  });
  const eq = Object.fromEntries((await db.equipment.findMany({ select: { id: true, name: true, tag: true } })).map((e) => [e.tag, e]));
  // [märkning, vad, månader emellan, spärrar, senast gjord]
  const plan: [string, string, number, boolean, string][] = [
    ["M-001", "Kalibrering", 12, true, addMonths(today, -5)],
    // Ska göras om tre veckor: visas som Snart dags.
    ["M-002", "Kalibrering", 12, true, addMonths(addDays(today, 21), -12)],
    ["M-007", "Kalibrering", 24, true, addMonths(today, -10)],
    ["T-01", "Besiktning", 12, true, addMonths(today, -4)],
    ["T-01", "Service", 12, false, addMonths(today, -7)],
    ["V-03", "Service", 12, false, addMonths(today, -8)],
  ];
  await db.equipmentCheck.createMany({ data: plan.map(([tag, name, months, blocks]) => ({ equipmentId: eq[tag]!.id, equipmentName: label(eq[tag]!), name, months, blocks })) });
  const checks = await db.equipmentCheck.findMany({ select: { id: true, name: true, months: true, equipmentId: true, equipmentName: true } });
  const johan = { doneById: people.staff, doneByName: "Johan Berg" };
  await db.equipmentRecord.createMany({
    data: plan.map(([tag, name, months, , doneAt]) => {
      const c = checks.find((x) => x.equipmentId === eq[tag]!.id && x.name === name)!;
      return { checkId: c.id, equipmentName: c.equipmentName, checkName: name, doneAt: fromIso(doneAt), result: "ok", nextAt: fromIso(addMonths(doneAt, months)), note: name === "Kalibrering" ? "Kalibrerad av Mätcenter Norr." : "", location: name === "Kalibrering" ? "Mappen Kalibrering på servern" : "", ...johan };
    }),
  });
}
