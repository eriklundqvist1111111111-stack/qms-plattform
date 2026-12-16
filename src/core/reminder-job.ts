/**
 * Morgonens körning (docs/paminnelser.md): går igenom varje enhet i varje riktigt företag och skickar
 * påminnelser till dem som vill ha dem. Måndagar skickas veckans sammanfattning i stället.
 * Grunden känner inte till modulerna: den som anropar skickar med `collect`, som hämtar det modulerna har
 * med datum.
 */
import "server-only";
import { todayIso } from "./dates";
import { prisma } from "./db";
import { appUrl, sendEmail } from "./email";
import { dayKey } from "./format";
import { langOf, MESSAGES, type Lang } from "./i18n";
import { composeDaily, composeWeekly, isMonday, pickDaily, pickWeekly, type DueItem } from "./reminders";
import { isAdmin } from "./roles";
import { unscoped, withUnit } from "./scope";

export type Collect = (unit: { id: string; company: { isDemo: boolean; modules: string[] } }, lang: Lang) => Promise<DueItem[]>;
export type JobResult = { units: number; sent: number; skipped: number; failed: number };
type JobUnit = { id: string; company: { isDemo: boolean; modules: string[]; pack: string } };
/** Något som ska göras för varje enhet innan påminnelserna samlas in, t.ex. att guiden bockar av det appen ser är gjort. */
export type Before = (unit: JobUnit, lang: Lang) => Promise<unknown>;

export async function runDaily(collect: Collect, now = new Date(), before?: Before): Promise<JobResult> {
  const result: JobResult = { units: 0, sent: 0, skipped: 0, failed: 0 };
  const today = todayIso(now);
  const monday = isMonday(now);
  // Demoföretag får aldrig e-post, och hoppas över helt.
  const units = await unscoped(() => prisma.unit.findMany({ where: { company: { isDemo: false, status: { not: "CLOSED" } } }, include: { company: true }, orderBy: { createdAt: "asc" } }));
  for (const unit of units) {
    result.units++;
    const lang = langOf(unit.company.language);
    const all = MESSAGES[lang];
    await withUnit(unit.id, async () => {
      await before?.(unit, lang);
      const users = await prisma.user.findMany({ where: { active: true }, select: { id: true, name: true, role: true, notifyReminders: true, notifyWeekly: true, account: { select: { email: true } } } });
      if (!users.some((u) => (monday ? u.notifyWeekly : u.notifyReminders))) return;
      const actions = await prisma.action.findMany({ where: { doneAt: null, dueDate: { not: null } }, select: { id: true, title: true, dueDate: true, responsibleId: true } });
      const items: DueItem[] = [
        ...actions.map((a) => ({ key: `action:${a.id}`, ownerId: a.responsibleId, title: a.title, due: dayKey(a.dueDate!), source: all.mail.sourcePlan })),
        ...(await collect(unit, lang)),
      ];
      const week = pickWeekly(items, today);
      for (const u of users) {
        const who = { name: u.name, company: unit.company.name, unit: unit.name, lang, appUrl: appUrl(), now };
        const mine = (list: DueItem[]) => list.filter((i) => i.ownerId === u.id);
        const mail = monday
          ? u.notifyWeekly ? composeWeekly({ late: mine(week.late), week: mine(week.week) }, isAdmin(u.role) ? { late: week.late.length, week: week.week.length } : null, who, all) : null
          : u.notifyReminders ? composeDaily(pickDaily(items, u.id, today), who, all) : null;
        if (!mail) continue;
        const status = await sendEmail({ key: `${monday ? "weekly" : "daily"}:${u.id}:${today}`, to: u.account.email, ...mail, isDemo: false });
        if (status === "SENT") result.sent++;
        else if (status === "FAILED") result.failed++;
        else result.skipped++;
      }
    });
  }
  return result;
}
