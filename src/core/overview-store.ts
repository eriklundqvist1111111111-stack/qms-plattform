/** Hämtar det översikten visar för den aktuella enheten. */
import "server-only";
import { prisma } from "./db";
import type { Lang, Messages } from "./i18n";
import { pickSoon, pickTodo, summary, type TodoItem } from "./overview";
import { warnDaysFor } from "./unit-store";

export async function loadOverview(unitId: string, m: Messages["overview"], lang: Lang, now = new Date(), first: TodoItem[] = []) {
  const warnDays = await warnDaysFor(unitId);
  const open = await prisma.action.findMany({
    where: { doneAt: null },
    select: { id: true, title: true, why: true, priority: true, dueDate: true, responsible: { select: { name: true } } },
  });
  const todo = pickTodo({ open, first, now, m, lang });
  return { todo, soon: pickSoon(open, todo, now, 5, warnDays), summary: summary(open, m, now, warnDays), warnDays };
}
