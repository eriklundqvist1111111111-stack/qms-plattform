import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { prisma } from "@/core/db";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { workEnvContent } from "@/modules/workenv/content-for";
import { messages } from "@/modules/workenv/messages";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].sheetTitle };
}

/** En fördelning på papper: vem, vilka uppgifter, vad som gäller, och rader för båda underskrifterna. */
export default async function AssignmentPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("workenv");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const { id } = await params;
  const a = await withUnit(user.unitId, () => prisma.taskAssignment.findFirst({ where: { id } }));
  if (!a) notFound();
  const options = workEnvContent(user.pack).tasks;
  const tasks = [...a.tasks.map((k) => options.find((t) => t.key === k)?.label[lang] ?? k), ...a.otherTasks.split(/\r?\n/).map((t) => t.trim()).filter(Boolean)];
  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.tasksTitle} title={a.assigneeName}>
          <Link href="/workenv/tasks" className="btn-on-fade">{m.back}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <article aria-label={m.sheetTitle} className="card flex flex-col gap-5 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-1 border-b border-line pb-3">
          <h2 className="h2">{m.sheetTitle}</h2>
          <p>{user.companyName}{user.unitName === user.companyName ? "" : `, ${user.unitName}`}</p>
        </header>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
          <dt className="font-semibold">{m.sheetTo}</dt>
          <dd>{a.assigneeName}, {a.assigneeRole}</dd>
          <dt className="font-semibold">{m.sheetFrom}</dt>
          <dd>{a.assignedBy}</dd>
          <dt className="font-semibold">{m.sheetWhere}</dt>
          <dd>{fmt(m.sheetWhereLine, { area: a.area, day: formatDay(a.validFrom, now, lang) })}</dd>
        </dl>
        <section className="flex flex-col gap-1.5">
          <h3 className="font-semibold">{m.sheetTasks}</h3>
          <ul className="list-disc pl-5 leading-7">{tasks.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
        <p className="leading-relaxed">{m.terms}</p>
        {a.acknowledgedAt && <p className="font-semibold">{fmt(m.sheetAcknowledged, { day: formatDay(a.acknowledgedAt, now, lang) })}</p>}
        <div className="grid gap-8 pt-10 sm:grid-cols-2">
          {[m.signGiver, m.signTaker].map((label) => (
            <p key={label} className="border-t border-ink pt-1.5 text-sm">{label}</p>
          ))}
        </div>
      </article>
    </>
  );
}
