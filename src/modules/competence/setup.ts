/**
 * Demons kompetensregister. Ligger för sig, utan något som bara går att köra i appen, så att prisma/seed.ts
 * kan använda det vid bygget.
 */
import type { Db } from "@/core/audit";
import { addMonths, fromIso, toIso, todayIso } from "@/core/dates";
import type { DemoIds } from "@/core/demo";
import { DEFAULT_CONTENT } from "./defaults";

const addDays = (iso: string, n: number) => toIso(new Date(fromIso(iso).getTime() + n * 86_400_000));

/**
 * Fem personer och fyra kompetenser. Inget har gått ut (då skulle demons översikt ändras), men ett intyg
 * går ut snart och en person saknar en kurs som alla ska ha. Raderna läggs in med ett anrop per tabell
 * (bygget körs mot en databas långt bort).
 */
export async function demo(db: Db, { people, now }: DemoIds): Promise<void> {
  const today = todayIso(now);
  const intro = DEFAULT_CONTENT.intro.map((p) => p.key);
  await db.staff.createMany({
    data: [
      { name: "Anna Ek", title: "Vd", userId: people.admin, introDone: intro, introDoneAt: fromIso(addMonths(today, -30)) },
      { name: "Johan Berg", title: "Verkstadschef", userId: people.staff, introDone: intro, introDoneAt: fromIso(addMonths(today, -24)) },
      { name: "Lena Holm", title: "Svetsare", userId: people.safety, introDone: intro, introDoneAt: fromIso(addMonths(today, -18)) },
      { name: "Omar Said", title: "Truckförare", introDone: intro, introDoneAt: fromIso(addMonths(today, -9)) },
      { name: "Elin Vik", title: "Montör", introDone: intro.slice(0, 5) },
    ],
  });
  await db.skill.createMany({
    data: [
      { name: "Brandskyddsutbildning", validMonths: 36, forAll: true },
      { name: "Första hjälpen och HLR", validMonths: 12 },
      { name: "Heta arbeten", validMonths: 60 },
      { name: "Truckförare", validMonths: null },
    ],
  });
  const staff = Object.fromEntries((await db.staff.findMany({ select: { id: true, name: true } })).map((s) => [s.name, s.id]));
  const skills = Object.fromEntries((await db.skill.findMany({ select: { id: true, name: true, validMonths: true } })).map((s) => [s.name, s]));
  // [person, kompetens, månader sedan]. Elin har inte gått brandskyddsutbildningen än.
  const taken: [string, string, number][] = [
    ["Anna Ek", "Brandskyddsutbildning", 14], ["Johan Berg", "Brandskyddsutbildning", 14], ["Lena Holm", "Brandskyddsutbildning", 14], ["Omar Said", "Brandskyddsutbildning", 9],
    ["Johan Berg", "Första hjälpen och HLR", 5], ["Lena Holm", "Första hjälpen och HLR", 11],
    ["Lena Holm", "Heta arbeten", 20], ["Johan Berg", "Truckförare", 40], ["Omar Said", "Truckförare", 9],
  ];
  await db.staffSkill.createMany({
    data: taken.map(([name, skill, months]) => {
      const s = skills[skill]!;
      // Lenas HLR går ut om tre veckor: den visas som Går ut snart.
      const takenAt = name === "Lena Holm" && skill === "Första hjälpen och HLR" ? addMonths(addDays(today, 20), -12) : addMonths(today, -months);
      return { staffId: staff[name]!, skillId: s.id, staffName: name, skillName: skill, takenAt: fromIso(takenAt), expiresAt: s.validMonths ? fromIso(addMonths(takenAt, s.validMonths)) : null, note: "" };
    }),
  });
}
