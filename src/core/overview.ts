/**
 * Översikten: vad som ska göras först (högst tre saker) och vad som händer snart.
 * Rena funktioner, så att de går att testa utan databas.
 */
import { formatDay, isOverdue } from "./format";
import { fmt, type Lang, type Messages } from "./i18n";

export type OpenAction = { id: string; title: string; why: string | null; priority: number; dueDate: Date | null };

export type TodoItem = { key: string; title: string; text: string; href: string; urgent: boolean };

export const MAX_TODO = 3;
/** Varningstiden om enheten inte har någon egen (Unit.warnDays). */
export const SOON_DAYS = 30;

type Input = {
  open: OpenAction[];
  /** Det modulerna vill ha överst (t.ex. en rapport som väntar). Kommer före åtgärderna. */
  first?: TodoItem[];
  now?: Date;
  m: Messages["overview"];
  lang: Lang;
};

/**
 * Viktigast först: det som brådskar (modulernas brådskande saker och försenade åtgärder), sedan det
 * modulerna vill visa utan att det brådskar, och sist åtgärderna efter vikt och datum.
 */
export function pickTodo({ open: all, first = [], now = new Date(), m, lang }: Input): TodoItem[] {
  const out: TodoItem[] = first.filter((t) => t.urgent);
  // En modul kan lyfta fram en av sina egna åtgärder (raden har då åtgärdens id som nyckel). Då visas
  // åtgärden inte en gång till.
  const lifted = new Set(first.map((t) => t.key));
  const open = all.filter((a) => !lifted.has(a.id));
  const overdue = open.filter((a) => isOverdue(a.dueDate, now)).sort(byDue);
  const one = overdue[0];
  if (overdue.length === 1 && one) {
    out.push({ key: `late-${one.id}`, title: one.title, text: fmt(m.lateOne, { day: formatDay(one.dueDate!, now, lang) }), href: "/plan?show=late", urgent: true });
  } else if (overdue.length > 1) {
    const titles = `${overdue.slice(0, 2).map((a) => a.title).join(` ${m.and} `)}${overdue.length > 2 ? ` ${m.more}` : ""}.`;
    out.push({ key: "late", title: fmt(m.lateMany, { n: overdue.length }), text: titles, href: "/plan?show=late", urgent: true });
  }
  out.push(...first.filter((t) => !t.urgent));
  const rest = open.filter((a) => !isOverdue(a.dueDate, now)).sort((a, b) => a.priority - b.priority || byDue(a, b));
  for (const a of rest) {
    if (out.length >= MAX_TODO) break;
    const due = a.dueDate ? fmt(m.dueBy, { day: formatDay(a.dueDate, now, lang) }) : "";
    out.push({ key: a.id, title: a.title, text: `${due} ${a.why ?? ""}`.trim(), href: `/plan#a-${a.id}`, urgent: false });
  }
  return out.slice(0, MAX_TODO);
}

/** Det som ska vara klart de närmaste veckorna och inte redan står överst. */
export function pickSoon<T extends OpenAction>(open: T[], shown: TodoItem[], now = new Date(), limit = 5, days = SOON_DAYS): T[] {
  const shownIds = new Set(shown.map((t) => t.key));
  const until = new Date(now.getTime() + days * 86_400_000);
  return open
    .filter((a) => a.dueDate && !isOverdue(a.dueDate, now) && a.dueDate <= until && !shownIds.has(a.id))
    .sort(byDue)
    .slice(0, limit);
}

/** Meningen i rubrikfältet: hur mycket som är försenat och hur mycket som ska vara klart snart. */
export function summary(open: OpenAction[], m: Messages["overview"], now = new Date(), days = SOON_DAYS): string {
  const until = new Date(now.getTime() + days * 86_400_000);
  const late = open.filter((a) => isOverdue(a.dueDate, now)).length;
  const soon = open.filter((a) => a.dueDate && !isOverdue(a.dueDate, now) && a.dueDate <= until).length;
  return fmt(m.summaryJoin, {
    late: late === 0 ? m.summaryLateNone : late === 1 ? m.summaryLateOne : fmt(m.summaryLateMany, { n: late }),
    soon: fmt(soon === 0 ? m.summarySoonNone : soon === 1 ? m.summarySoonOne : m.summarySoonMany, { n: soon, days }),
  });
}

function byDue(a: OpenAction, b: OpenAction): number {
  return (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity);
}
