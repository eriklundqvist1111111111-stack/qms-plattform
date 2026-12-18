/** Hämtar det översikten visar för den aktuella enheten. */
import "server-only";
import { prisma } from "./db";
import type { Lang, Messages } from "./i18n";
import { pickSoon, pickTodo, summary, type TodoItem } from "./overview";
import { warnDaysFor } from "./unit-store";

type Words = <T extends { title: string; why?: string | null; source?: string | null; sourceKey?: string | null }>(action: T) => T;

/** `words` skriver om en åtgärds text innan den visas (guidens åtgärder på det valda språket). */
export async function loadOverview(unitId: string, m: Messages["overview"], lang: Lang, now = new Date(), first: TodoItem[] = [], words: Words = (a) => a) {
  const warnDays = await warnDaysFor(unitId);
  const open = (await prisma.action.findMany({
    where: { doneAt: null },
    select: { id: true, title: true, why: true, priority: true, dueDate: true, source: true, sourceKey: true, responsible: { select: { name: true } } },
  })).map(words);
  const todo = pickTodo({ open, first, now, m, lang });
  return { todo, soon: pickSoon(open, todo, now, 5, warnDays), summary: summary(open, m, now, warnDays), warnDays };
}
