/**
 * Läget på en av personens enheter, till sidan med alla enheter (docs/grunden.md): samma saker som enhetens
 * egen översikt visar, räknade med personens roll där. Ligger här, utanför grunden, eftersom det frågar
 * modulerna och paketets guide.
 */
import "server-only";
import type { SessionUser } from "@/core/auth";
import { prisma } from "@/core/db";
import { isOverdue } from "@/core/format";
import { fmt, type Lang, type Messages } from "@/core/i18n";
import { loadOverview } from "@/core/overview-store";
import type { Role } from "@/core/roles";
import { withUnit } from "@/core/scope";
import type { UnitStatus } from "@/core/units-overview";
import { activeHooks } from "@/modules/hook-registry";
import { guideFor } from "./guide-for";

type Row = { userId: string; unitId: string; unitName: string; role: Role };

export async function unitStatus(user: SessionUser, row: Row, m: Messages, lang: Lang, now = new Date()): Promise<UnitStatus> {
  // Personen som hen är på den enheten: modulerna visar det som rollen där får se.
  const there: SessionUser = { ...user, id: row.userId, unitId: row.unitId, unitName: row.unitName, role: row.role };
  const ctx = { user: there, lang, now };
  const fromModules = (await Promise.all(activeHooks(there).map((a) => a.hooks.todo?.(ctx) ?? []))).flat();
  const guide = (await guideFor(there)).state;
  const left = guide.total - guide.answered;
  const guideTodo = guide.next ? [{ key: "guide", title: guide.answered > 0 ? m.guide.todoContinue : m.guide.todoStart, text: left === 1 ? m.guide.todoTextOne : fmt(m.guide.todoText, { n: left }), href: "/guide", urgent: false }] : [];
  return withUnit(row.unitId, async () => {
    const { todo } = await loadOverview(row.unitId, m.overview, lang, now, [...guideTodo, ...fromModules]);
    const open = await prisma.action.findMany({ where: { doneAt: null }, select: { dueDate: true } });
    const late = open.filter((a) => isOverdue(a.dueDate, now)).length;
    return {
      unitId: row.unitId, userId: row.userId, name: row.unitName, role: row.role, todo,
      urgent: fromModules.filter((t) => t.urgent).length + late, late, open: open.length,
      guide: guide.total > 0 ? { answered: guide.answered, total: guide.total } : null,
    };
  });
}
