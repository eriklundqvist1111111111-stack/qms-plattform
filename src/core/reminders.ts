/**
 * Påminnelser via e-post (docs/paminnelser.md): vad som ska med och hur mejlet lyder. Rena funktioner,
 * hämtade från förskoleappen. Ett mejl innehåller bara titlar och datum, aldrig en rapports text.
 */
import { daysBetween, fromIso } from "./dates";
import { formatDay } from "./format";
import { fmt, type Lang, type Messages } from "./i18n";

/** Något med datum som någon ansvarar för: en åtgärd, eller det en modul har (granskning, aktivitet, kontroll). */
export type DueItem = { key: string; ownerId: string | null; title: string; due: string; source: string };

export type Mail = { subject: string; text: string };

/** Så många dagar i förväg påminner det dagliga mejlet. */
export const REMIND_DAYS = 3;
const MAX_LINES = 8;
const TZ = "Europe/Stockholm";

/** Måndag i svensk tid: då skickas veckans sammanfattning i stället för den dagliga påminnelsen. */
export function isMonday(now: Date): boolean {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short" }).format(now) === "Mon";
}

const byDue = (a: DueItem, b: DueItem) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title);

/** En vanlig dag: det som ska vara klart om tre dagar och det som blev försenat i går. Bara det personen ansvarar för. */
export function pickDaily(items: DueItem[], userId: string, today: string): { soon: DueItem[]; late: DueItem[] } {
  const mine = items.filter((i) => i.ownerId === userId);
  return { soon: mine.filter((i) => daysBetween(today, i.due) === REMIND_DAYS).sort(byDue), late: mine.filter((i) => daysBetween(today, i.due) === -1).sort(byDue) };
}

/** Måndagen: allt som är försenat och det som ska vara klart inom sju dagar. */
export function pickWeekly(items: DueItem[], today: string): { late: DueItem[]; week: DueItem[] } {
  const days = (i: DueItem) => daysBetween(today, i.due);
  return { late: items.filter((i) => days(i) < 0).sort(byDue), week: items.filter((i) => days(i) >= 0 && days(i) <= 7).sort(byDue) };
}

type Who = { name: string; company: string; unit: string; lang: Lang; appUrl: string; now: Date };

function lines(items: DueItem[], m: Messages["mail"], w: Who): string {
  const out = items.slice(0, MAX_LINES).map((i) => fmt(m.item, { title: i.title, source: i.source, day: formatDay(fromIso(i.due), w.now, w.lang) }));
  if (items.length > MAX_LINES) out.push(fmt(m.more, { n: items.length - MAX_LINES }));
  return out.join("\n");
}

function close(parts: string[], m: Messages["mail"], w: Who, app: string): string {
  if (w.appUrl) parts.push(`${m.open}\n${w.appUrl}/overview`);
  parts.push(fmt(m.footer, { app }));
  return parts.join("\n\n");
}

/** Den dagliga påminnelsen. Finns inget att säga blir det inget mejl (null). */
export function composeDaily(pick: { soon: DueItem[]; late: DueItem[] }, w: Who, all: Messages): Mail | null {
  const m = all.mail;
  const first = pick.late[0] ?? pick.soon[0];
  if (!first) return null;
  const parts = [fmt(m.hello, { name: w.name })];
  if (pick.late.length) parts.push(`${m.lateYesterday}\n${lines(pick.late, m, w)}`);
  if (pick.soon.length) parts.push(`${m.soonThree}\n${lines(pick.soon, m, w)}`);
  const count = pick.late.length || pick.soon.length;
  const subject = fmt(pick.late.length ? m.subjectLate : m.subjectSoon, { company: w.company, title: first.title, more: count > 1 ? m.andMore : "" });
  return { subject, text: close(parts, m, w, all.app.short) };
}

/**
 * Veckans sammanfattning: det personen själv ansvarar för, och för den som är ansvarig för enheten också
 * hur det ser ut på hela enheten (`unitTotals`). Finns inget alls att säga blir det inget mejl.
 */
export function composeWeekly(mine: { late: DueItem[]; week: DueItem[] }, unitTotals: { late: number; week: number } | null, w: Who, all: Messages): Mail | null {
  const m = all.mail;
  const anything = mine.late.length + mine.week.length + (unitTotals ? unitTotals.late + unitTotals.week : 0);
  if (!anything) return null;
  const parts = [fmt(m.hello, { name: w.name })];
  if (mine.late.length) parts.push(`${m.weeklyLate}\n${lines(mine.late, m, w)}`);
  if (mine.week.length) parts.push(`${m.weeklyWeek}\n${lines(mine.week, m, w)}`);
  if (!mine.late.length && !mine.week.length) parts.push(m.weeklyNone);
  if (unitTotals) parts.push(fmt(m.weeklyUnit, { unit: w.unit, late: unitTotals.late, week: unitTotals.week }));
  return { subject: fmt(m.subjectWeekly, { company: w.company }), text: close(parts, m, w, all.app.short) };
}
