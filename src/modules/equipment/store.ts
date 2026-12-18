/**
 * Utrustningsregistret ur databasen. Allt går genom spärren (src/core/db.ts), så bara den aktuella enhetens
 * utrustning syns.
 */
import "server-only";
import { toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { byName } from "@/core/sort";
import { checkState, isBlocking, isLate, label, SOURCE, warnFor } from "./rules";

export { warnDaysFor } from "@/core/unit-store";

const iso = (d: Date | null) => (d ? toIso(d) : null);

/** All utrustning med det som görs regelbundet, läget och spärren, och summan för den som används. */
export async function loadEquipment(warnDays: number, today = todayIso(), where: { placeId?: string; active?: boolean } = {}) {
  const rows = await prisma.equipment.findMany({
    where,
    include: { owner: { select: { name: true } }, place: { select: { name: true } }, checks: { include: { records: { orderBy: [{ doneAt: "desc" }, { createdAt: "desc" }], include: { file: { select: { id: true, name: true, size: true } } } } } } },
  });
  const list = byName(rows).map((e) => {
    const all = byName(e.checks).map((c) => {
      const latest = c.records[0];
      const state = checkState(latest ? { result: latest.result, nextAt: iso(latest.nextAt) } : null, today, warnFor(warnDays, c.months, c.every));
      return { ...c, latest: latest ?? null, state, late: isLate(state.kind, c.blocks) };
    });
    const checks = all.filter((c) => c.active);
    return { ...e, label: label(e), checks, retired: all.filter((c) => !c.active), blocking: checks.filter(isBlocking) };
  });
  const active = list.filter((e) => e.active);
  const total = { blocked: 0, late: 0, soon: 0 };
  for (const e of active) {
    if (e.blocking.length) total.blocked++;
    total.late += e.checks.filter((c) => c.late).length;
    total.soon += e.checks.filter((c) => c.state.kind === "soon").length;
  }
  return { list, active, total };
}

/** Åtgärderna som har kommit från tillfällen, per tillfälle. */
export async function recordActions() {
  const actions = await prisma.action.findMany({ where: { source: SOURCE }, select: { id: true, sourceKey: true, title: true, doneAt: true } });
  return new Map(actions.flatMap((a) => (a.sourceKey ? [[a.sourceKey, a] as const] : [])));
}

/** De som har en inloggning, och platserna, till valen på en utrustning. */
export async function loadChoices() {
  const [users, places] = await Promise.all([
    prisma.user.findMany({ where: { active: true }, select: { id: true, name: true } }),
    prisma.place.findMany({ where: { active: true }, select: { id: true, name: true } }),
  ]);
  return { users: byName(users), places: byName(places) };
}

export type Status = { key: string; equipmentId: string; equipment: string; check: string; blocks: boolean; kind: ReturnType<typeof checkState>["kind"]; next: string | null; late: boolean; ownerId: string | null; owner: string | null };

/**
 * Läget för allt som görs regelbundet med den utrustning som används. Till översikten, menyn, Året,
 * påminnelserna och guiden. Det som kommer först står först; det utan datum sist.
 */
export async function statuses(warnDays: number, today = todayIso()): Promise<Status[]> {
  const { active } = await loadEquipment(warnDays, today, { active: true });
  return active
    .flatMap((e) => e.checks.map((c) => ({ key: c.id, equipmentId: e.id, equipment: e.label, check: c.name, blocks: c.blocks, kind: c.state.kind, next: c.state.next, late: c.late, ownerId: e.ownerId, owner: e.owner?.name ?? null })))
    .sort((a, b) => (a.next ?? "9").localeCompare(b.next ?? "9") || a.equipment.localeCompare(b.equipment, "sv"));
}
