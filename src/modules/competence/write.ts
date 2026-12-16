/**
 * Sparar i kompetensregistret: personalen, kompetenserna, tillfällena och introduktionen. Körs i en ändring
 * (`asUser`) för enheten. Ligger för sig, utan något som bara går att köra i appen, så att demon kan
 * använda det.
 */
import type { Db } from "@/core/audit";
import { fromIso } from "@/core/dates";
import type { IntroPoint } from "./content";
import { expiryFor, type RecordInput } from "./rules";

type StaffInput = { name: string; title: string; userId: string };

/** Inloggningen måste vara en aktiv användare på enheten (spärren ser till att den är på enheten). */
async function userFor(db: Db, userId: string): Promise<string | null | "gone"> {
  if (!userId) return null;
  return (await db.user.findFirst({ where: { id: userId, active: true }, select: { id: true } }))?.id ?? "gone";
}

export async function createStaff(db: Db, input: StaffInput): Promise<{ id: string } | "used" | "user"> {
  const userId = await userFor(db, input.userId);
  if (userId === "gone") return "user";
  // Namnet kontrolleras först: ett fel mitt i en ändring avbryter hela ändringen.
  if (await db.staff.findFirst({ where: { name: { equals: input.name, mode: "insensitive" } }, select: { id: true } })) return "used";
  return db.staff.create({ data: { name: input.name, title: input.title, userId }, select: { id: true } });
}

export async function updateStaff(db: Db, id: string, input: StaffInput): Promise<"ok" | "used" | "user" | "gone"> {
  const userId = await userFor(db, input.userId);
  if (userId === "gone") return "user";
  const staff = await db.staff.findFirst({ where: { id } });
  if (!staff) return "gone";
  if (await db.staff.findFirst({ where: { id: { not: id }, name: { equals: input.name, mode: "insensitive" } }, select: { id: true } })) return "used";
  if (staff.name !== input.name || staff.title !== input.title || staff.userId !== userId) {
    await db.staff.update({ where: { id }, data: { name: input.name, title: input.title, userId } });
    // Namnet står också på tillfällena, så att de går att läsa i ändringsloggen.
    if (staff.name !== input.name) await db.staffSkill.updateMany({ where: { staffId: id }, data: { staffName: input.name } });
  }
  return "ok";
}

export async function setStaffActive(db: Db, id: string, active: boolean): Promise<void> {
  await db.staff.updateMany({ where: { id, active: !active }, data: { active } });
}

/**
 * Bockar av eller ur en punkt i introduktionen. När alla punkter är gjorda sparas dagen; bockas något ur
 * igen är introduktionen inte klar längre.
 */
export async function setIntroPoint(db: Db, id: string, points: IntroPoint[], key: string, done: boolean, now = new Date()): Promise<boolean> {
  if (!points.some((p) => p.key === key)) return false;
  const staff = await db.staff.findFirst({ where: { id }, select: { introDone: true, introDoneAt: true } });
  if (!staff) return false;
  const set = new Set(staff.introDone);
  if (done) set.add(key);
  else set.delete(key);
  const introDone = points.map((p) => p.key).filter((k) => set.has(k));
  if (introDone.join() === staff.introDone.join()) return true;
  const complete = introDone.length === points.length;
  await db.staff.update({ where: { id }, data: { introDone, introDoneAt: complete ? (staff.introDoneAt ?? now) : null } });
  return true;
}

type SkillInput = { name: string; validMonths: number | null; forAll: boolean };

export async function createSkill(db: Db, input: SkillInput): Promise<{ id: string } | "used"> {
  if (await db.skill.findFirst({ where: { name: { equals: input.name, mode: "insensitive" } }, select: { id: true } })) return "used";
  return db.skill.create({ data: input, select: { id: true } });
}

/** Ändrar en kompetens. Giltighetstiden gäller nya tillfällen: de som redan finns behåller sitt slutdatum. */
export async function updateSkill(db: Db, id: string, input: SkillInput): Promise<"ok" | "used" | "gone"> {
  const skill = await db.skill.findFirst({ where: { id } });
  if (!skill) return "gone";
  if (await db.skill.findFirst({ where: { id: { not: id }, name: { equals: input.name, mode: "insensitive" } }, select: { id: true } })) return "used";
  if (skill.name !== input.name || skill.validMonths !== input.validMonths || skill.forAll !== input.forAll) {
    await db.skill.update({ where: { id }, data: input });
    if (skill.name !== input.name) await db.staffSkill.updateMany({ where: { skillId: id }, data: { skillName: input.name } });
  }
  return "ok";
}

export async function setSkillActive(db: Db, id: string, active: boolean): Promise<void> {
  await db.skill.updateMany({ where: { id, active: !active }, data: { active } });
}

/**
 * Ett tillfälle för en eller flera personer. Slutdatumet är det valda, annars dagen plus kompetensens
 * giltighetstid. Bara personer som arbetar kvar på enheten får en rad. Svarar hur många som sparades.
 */
export async function addRecords(db: Db, input: RecordInput): Promise<number | "skill"> {
  const skill = await db.skill.findFirst({ where: { id: input.skillId, active: true } });
  if (!skill) return "skill";
  const staff = await db.staff.findMany({ where: { id: { in: input.staffIds }, active: true }, select: { id: true, name: true } });
  const expires = expiryFor(input.takenAt, skill.validMonths, input.expiresAt);
  for (const s of staff) {
    await db.staffSkill.create({ data: { staffId: s.id, skillId: skill.id, staffName: s.name, skillName: skill.name, takenAt: fromIso(input.takenAt), expiresAt: expires ? fromIso(expires) : null, note: input.note } });
  }
  return staff.length;
}

/** Tar bort ett tillfälle som lagts in fel. Det står kvar i ändringsloggen. */
export async function removeRecord(db: Db, id: string): Promise<void> {
  await db.staffSkill.deleteMany({ where: { id } });
}

// ---- Introduktionen via QR-kod ----

/** Slår på eller av introduktionen via platsernas QR-koder. Samma läge sparas inte om. */
export async function setIntroQr(db: Db, on: boolean): Promise<void> {
  const setup = await db.competenceSetup.findFirst();
  if (!setup) {
    if (on) await db.competenceSetup.create({ data: { introQr: true } });
  } else if (setup.introQr !== on) await db.competenceSetup.update({ where: { id: setup.id }, data: { introQr: on } });
}

/** Någon har gått igenom introduktionen via QR-koden: namnet, punkterna som de stod, och platsen. */
export async function addIntroRun(db: Db, run: { name: string; points: string[]; placeName: string; now?: Date }): Promise<void> {
  await db.introRun.create({ data: { name: run.name, points: run.points, placeName: run.placeName, doneAt: run.now ?? new Date() } });
}

/** Tar bort en rad som lagts in fel eller på skoj. Den står kvar i ändringsloggen. */
export async function removeIntroRun(db: Db, id: string): Promise<void> {
  await db.introRun.deleteMany({ where: { id } });
}
