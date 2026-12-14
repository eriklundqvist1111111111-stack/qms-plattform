/**
 * Mejlet när en rapport kommer in via QR-koden (docs/paminnelser.md). Går till de ansvariga och
 * skyddsombuden som vill ha det. Innehåller bara ärendets nummer, platsen och en länk, **aldrig
 * rapportens text**: den kan innehålla vad som helst.
 */
import "server-only";
import { prisma } from "@/core/db";
import { appUrl, sendEmail } from "@/core/email";
import { fmt, MESSAGES, type Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { messages } from "./messages";

export async function notifyNewReport(unit: { id: string; companyName: string; isDemo: boolean }, report: { id: string; number: number; placeName: string }, lang: Lang): Promise<void> {
  const m = messages[lang];
  const url = appUrl();
  const parts = [fmt(m.mailText, { n: report.number, place: report.placeName }), ...(url ? [`${MESSAGES[lang].mail.open}\n${url}/reports/${report.id}`] : []), fmt(MESSAGES[lang].mail.footer, { app: MESSAGES[lang].app.short })];
  await withUnit(unit.id, async () => {
    const users = await prisma.user.findMany({ where: { active: true, notifyReports: true, role: { in: ["ADMIN", "SAFETY_REP"] } }, select: { id: true, account: { select: { email: true } } } });
    for (const u of users) {
      await sendEmail({ key: `report:${report.id}:${u.id}`, to: u.account.email, subject: fmt(m.mailSubject, { company: unit.companyName, n: report.number }), text: parts.join("\n\n"), isDemo: unit.isDemo });
    }
  });
}
