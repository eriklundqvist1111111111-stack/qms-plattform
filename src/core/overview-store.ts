/** Hämtar det översikten visar för den aktuella enheten. */
import "server-only";
import { prisma } from "./db";
import type { Lang, Messages } from "./i18n";
import { pickSoon, pickTodo, summary } from "./overview";

export async function loadOverview(m: Messages["overview"], lang: Lang, now = new Date()) {
  const open = await prisma.action.findMany({
    where: { doneAt: null },
    select: { id: true, title: true, why: true, priority: true, dueDate: true, responsible: { select: { name: true } } },
  });
  const todo = pickTodo({ open, now, m, lang });
  return { todo, soon: pickSoon(open, todo, now), summary: summary(open, m, now) };
}
