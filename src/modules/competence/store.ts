/**
 * Kompetensregistret ur databasen. Allt går genom spärren (src/core/db.ts), så bara den aktuella enhetens
 * personal och kompetenser syns.
 */
import "server-only";
import { toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { expiryStatus } from "@/core/expiry";
import { byName } from "@/core/sort";
import { cellsFor, countCells, latestRecords, type RecordRow } from "./rules";

export { warnDaysFor } from "@/core/unit-store";

const iso = (d: Date | null) => (d ? toIso(d) : null);

async function rows() {
  const [staff, skills, records] = await Promise.all([
    prisma.staff.findMany({ orderBy: { name: "asc" }, include: { user: { select: { name: true } } } }),
    prisma.skill.findMany({ orderBy: { name: "asc" } }),
    prisma.staffSkill.findMany({ orderBy: [{ takenAt: "desc" }, { createdAt: "desc" }] }),
  ]);
  const all: RecordRow[] = records.map((r) => ({ id: r.id, staffId: r.staffId, skillId: r.skillId, takenAt: toIso(r.takenAt), expiresAt: iso(r.expiresAt), note: r.note, createdAt: r.createdAt }));
  return { staff: byName(staff), skills: byName(skills), records: all, latest: latestRecords(all) };
}

/** Hela registret: varje person med sina kompetenser och lägen, och summan för enheten. */
export async function loadCompetence(warnDays: number, today = todayIso()) {
  const { staff, skills, records, latest } = await rows();
  const people = staff.map((s) => {
    const cells = cellsFor(s.id, skills, latest, today, warnDays);
    return { ...s, cells, counts: countCells(cells) };
  });
  const active = people.filter((p) => p.active);
  const total = active.reduce((n, p) => ({ expired: n.expired + p.counts.expired, soon: n.soon + p.counts.soon, missing: n.missing + p.counts.missing }), { expired: 0, soon: 0, missing: 0 });
  const holders = new Map<string, number>();
  for (const p of active) for (const c of p.cells) if (c.record) holders.set(c.skillId, (holders.get(c.skillId) ?? 0) + 1);
  return { people, skills, records, total, holders };
}

/**
 * Det som har ett slutdatum just nu: den gällande raden per person och kompetens, för de som arbetar kvar
 * och kompetenser som används. Till översikten, menyn, Året och påminnelserna. Det som går ut först står först.
 */
export async function expiring(warnDays: number, today = todayIso()) {
  const { staff, skills, latest } = await rows();
  const people = new Map(staff.filter((s) => s.active).map((s) => [s.id, s]));
  const used = new Map(skills.filter((s) => s.active).map((s) => [s.id, s]));
  return [...latest.values()]
    .flatMap((r) => {
      const person = people.get(r.staffId);
      const skill = used.get(r.skillId);
      return person && skill && r.expiresAt ? [{ id: r.id, staffId: person.id, name: person.name, userId: person.userId, skill: skill.name, validMonths: skill.validMonths, expiresAt: r.expiresAt, status: expiryStatus(r.expiresAt, today, warnDays) }] : [];
    })
    .sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
}

/** De som har en inloggning på enheten, till valet på en person. */
export async function loadUsers() {
  return prisma.user.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } });
}
