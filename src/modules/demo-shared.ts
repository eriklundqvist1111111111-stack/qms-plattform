/**
 * Det kökets och förskolans demoföretag har gemensamt (docs/demo.md): små hjälpare som lägger in platser,
 * dokument, personal, checklistor ur paketets förslag och aktiviteter i Året. Körs av prisma/seed.ts, utanför
 * appen. Många rader läggs in med ett anrop: mot databasen hos Neon tar varje anrop tid.
 */
import type { Db } from "@/core/audit";
import { addMonths, fromIso, todayIso } from "@/core/dates";
import type { DemoIds, DemoPerson } from "@/core/demo";
import { newPlaceCode } from "@/core/places";
import { packOf } from "@/packs/registry";
import { nextDate } from "./checks/rules";
import { onEnable as documentsStart } from "./documents/setup";
import { fireContent } from "./fire/content-for";
import { workEnvContent } from "./workenv/content-for";

export const NAMES: Record<DemoPerson, string> = { admin: "Anna Ek", staff: "Johan Berg", safety: "Lena Holm", reader: "Rut Sand" };

export const shiftDay = (now: Date, days: number) => new Date(fromIso(todayIso(now)).getTime() + days * 86_400_000).toISOString().slice(0, 10);
export const ago = (now: Date, days: number, hour = 9) => {
  const d = new Date(now.getTime() - days * 86_400_000);
  d.setUTCHours(hour, 15, 0, 0);
  return d > now ? now : d;
};

export async function addPlaces(db: Db, names: string[]): Promise<Record<string, { id: string; name: string }>> {
  await db.place.createMany({ data: names.map((name) => ({ name, code: newPlaceCode() })) });
  return Object.fromEntries((await db.place.findMany({ select: { id: true, name: true } })).map((p) => [p.name, p]));
}

/** Checklistor ur paketets förslag. `next` är dagar från i dag till nästa gång (annars efter intervallet). */
export async function addChecklists(db: Db, pack: string, picks: { key: string; owner: string; placeId?: string; viaQr?: boolean; next?: number }[], now: Date): Promise<void> {
  const templates = packOf(pack).content.checks?.templates ?? [];
  const today = todayIso(now);
  await db.checklist.createMany({
    data: picks.flatMap((p) => {
      const t = templates.find((x) => x.key === p.key);
      return t ? [{ name: t.name.sv, note: t.note?.sv ?? "", items: t.items.map((i) => i.sv), interval: t.interval, nextAt: fromIso(p.next === undefined ? nextDate(today, t.interval) : shiftDay(now, p.next)), ownerId: p.owner, placeId: p.placeId ?? null, viaQr: p.viaQr ?? false }] : [];
    }),
  });
}

export type DemoDoc = { code: string; title: string; area: string; type: string; owner: DemoPerson; location: string; version: string; review: number };

/** Dokument i registret, med en gällande version. `review` är dagar från i dag till granskningen. */
export async function addDocuments(db: Db, { people, now }: DemoIds, pack: string, docs: DemoDoc[]): Promise<void> {
  await documentsStart(db, "sv", packOf(pack).content.documents);
  const area = Object.fromEntries((await db.documentArea.findMany()).map((a) => [a.name, a.id]));
  const type = Object.fromEntries((await db.documentType.findMany()).map((t) => [t.name, t.id]));
  for (const d of docs) {
    const doc = await db.document.create({ data: { code: d.code, title: d.title, areaId: area[d.area] ?? Object.values(area)[0]!, typeId: type[d.type] ?? Object.values(type)[0]!, ownerId: people[d.owner], location: d.location } });
    const reviewAt = shiftDay(now, d.review);
    await db.documentVersion.create({ data: { documentId: doc.id, version: d.version, signedAt: fromIso(addMonths(reviewAt, -12)), validMonths: 12, reviewAt: fromIso(reviewAt), createdById: people.admin } });
  }
}

export type DemoStaff = { name: string; title: string; user?: DemoPerson; intro: "done" | "half"; monthsAgo?: number };

/** Personalen med introduktionen, kompetenserna, och vem som har gått vad ([person, kompetens, månader sedan]). */
export async function addCompetence(db: Db, { people, now }: DemoIds, pack: string, staff: DemoStaff[], skills: { name: string; validMonths: number | null; forAll?: boolean }[], taken: [string, string, number][]): Promise<void> {
  const today = todayIso(now);
  const intro = (packOf(pack).content.competence?.intro ?? []).map((p) => p.key);
  await db.staff.createMany({
    data: staff.map((s) => ({ name: s.name, title: s.title, userId: s.user ? people[s.user] : null, introDone: s.intro === "done" ? intro : intro.slice(0, Math.ceil(intro.length / 2)), introDoneAt: s.intro === "done" ? fromIso(addMonths(today, -(s.monthsAgo ?? 12))) : null })),
  });
  await db.skill.createMany({ data: skills.map((s) => ({ name: s.name, validMonths: s.validMonths, forAll: s.forAll ?? false })) });
  const staffId = Object.fromEntries((await db.staff.findMany({ select: { id: true, name: true } })).map((s) => [s.name, s.id]));
  const skill = Object.fromEntries((await db.skill.findMany({ select: { id: true, name: true, validMonths: true } })).map((s) => [s.name, s]));
  await db.staffSkill.createMany({
    data: taken.map(([name, what, months]) => {
      const s = skill[what]!;
      const takenAt = addMonths(today, -months);
      return { staffId: staffId[name]!, skillId: s.id, staffName: name, skillName: what, takenAt: fromIso(takenAt), expiresAt: s.validMonths ? fromIso(addMonths(takenAt, s.validMonths)) : null, note: "" };
    }),
  });
}

/** Aktiviteter i Året. `next` är dagar från i dag till nästa gång. */
export async function addYear(db: Db, { people, now }: DemoIds, list: { name: string; months: number; next: number; owner: DemoPerson; note?: string }[]): Promise<void> {
  await db.activity.createMany({ data: list.map((a) => ({ name: a.name, note: a.note ?? "", intervalMonths: a.months, nextAt: fromIso(shiftDay(now, a.next)), ownerId: people[a.owner] })) });
}

/** Arbetsmiljön: en fastställd policy ur paketets förslag, och ett eget skyddsombud. */
export async function addWorkEnv(db: Db, { people, now }: DemoIds, pack: string): Promise<void> {
  const c = workEnvContent(pack);
  await db.workPolicy.create({ data: { content: Object.fromEntries(c.policy.map((p) => [p.key, p.template.sv])), doneParts: c.policy.map((p) => p.key), adoptedAt: ago(now, 80), adoptedById: people.admin, adoptedByName: NAMES.admin } });
  await db.safetyRep.create({ data: { kind: "own", name: NAMES.safety, contact: "" } });
}

/** Brandskyddet: vem som ansvarar, reglerna ur paketets förslag, utbildningen och en utrymningsövning. */
export async function addFire(db: Db, { people, now }: DemoIds, pack: string, info: { ownerNote: string; landlord: string; equipment: string; assembly: string; trainingNote: string; drill: { people: number; seconds: number; scenario: string; wentWell: string; improve: string } }): Promise<void> {
  const c = fireContent(pack);
  const today = todayIso(now);
  await db.fireInfo.create({ data: { owner: "shared", ownerNote: info.ownerNote, landlord: info.landlord, leadName: NAMES.staff, equipment: info.equipment, assembly: info.assembly, rules: c.rules.sv, trainingAt: fromIso(addMonths(today, -10)), trainingNote: info.trainingNote } });
  await db.fireDrill.create({
    data: { heldAt: fromIso(addMonths(today, -4)), people: info.drill.people, seconds: info.drill.seconds, scenario: info.drill.scenario, checks: c.drill.map((d) => d.key), wentWell: info.drill.wentWell, improve: info.drill.improve, nextAt: fromIso(addMonths(today, 8)), doneById: people.staff, doneByName: NAMES.staff },
  });
}

/** Krisplanen: fastställd, med en telefonlista. Rutinerna är paketets förslag. */
export async function addCrisis(db: Db, { people, now }: DemoIds, contacts: [string, string][]): Promise<void> {
  await db.crisisContact.createMany({ data: contacts.map(([label, phone], sort) => ({ label, phone, sort })) });
  await db.crisisPlan.create({ data: { adoptedAt: ago(now, 50), adoptedById: people.admin, adoptedByName: NAMES.admin } });
}
