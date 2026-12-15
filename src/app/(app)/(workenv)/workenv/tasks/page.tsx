import type { Metadata } from "next";
import Link from "next/link";
import { Chip, type Tone } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { workEnvContent } from "@/modules/workenv/content-for";
import { messages } from "@/modules/workenv/messages";
import { assignmentState, type AssignmentState } from "@/modules/workenv/rules";
import { loadWorkEnv } from "@/modules/workenv/store";
import { AckButton, AssignmentForm, EndButton } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].tasksTitle };
}


/** Uppgiftsfördelningen: vem som har fått vilka uppgifter. Personen kvitterar i appen eller skriver under på papper. */
export default async function TasksPage() {
  const user = await requireModule("workenv");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const options = workEnvContent(user.pack).tasks;
  const data = await withUnit(user.unitId, loadWorkEnv);
  const admin = isAdmin(user.role);
  const active = data.assignments.filter((a) => !a.endedAt);
  const ended = data.assignments.filter((a) => a.endedAt);
  const taskLabel = (key: string) => options.find((t) => t.key === key)?.label[lang] ?? key;
  const tone: Record<AssignmentState, Tone> = { acknowledged: "ok", waiting: "info", paper: "neutral", ended: "neutral" };
  const stateLabel = (a: (typeof data.assignments)[number]) => {
    const s = assignmentState(a);
    return s === "acknowledged" ? fmt(m.stateAcknowledged, { day: formatDay(a.acknowledgedAt!, now, lang) }) : s === "ended" ? fmt(m.stateEnded, { day: formatDay(a.endedAt!, now, lang) }) : s === "waiting" ? m.stateWaiting : m.statePaper;
  };
  const waiting = active.filter((a) => a.assigneeId && !a.acknowledgedAt).length;
  return (
    <>
      <Hero eyebrow={m.title} title={m.tasksTitle} summary={active.length === 0 ? m.tasksNone : `${active.length === 1 ? m.tasksCountOne : fmt(m.tasksCount, { n: active.length })}${waiting ? ` ${fmt(m.tasksWaiting, { n: waiting })}` : ""}`}>
        <Link href="/workenv" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <p className="max-w-[75ch] text-muted">{m.tasksHelp}</p>

      <section aria-labelledby="we-active-title" className="card flex flex-col gap-3 p-6">
        <h2 id="we-active-title" className="h2">{m.tasksActive}</h2>
        {active.length === 0 ? (
          <p className="text-muted">{m.tasksEmpty}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {active.map((a) => (
              <li key={a.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <b className="min-w-0 flex-1 basis-56 font-semibold break-words">{a.assigneeName}</b>
                  <Chip tone={tone[assignmentState(a)]}>{stateLabel(a)}</Chip>
                </div>
                <p className="text-sm text-muted">{fmt(m.assignmentLine, { role: a.assigneeRole, area: a.area, day: formatDay(a.validFrom, now, lang) })} · {fmt(m.assignedByLine, { name: a.assignedBy })}</p>
                <ul className="list-disc pl-5 text-sm leading-6">
                  {a.tasks.map((k) => <li key={k}>{taskLabel(k)}</li>)}
                  {a.otherTasks.split(/\r?\n/).map((t) => t.trim()).filter(Boolean).map((t) => <li key={t}>{t}</li>)}
                </ul>
                {a.assigneeId === user.id && !a.acknowledgedAt && <AckButton m={m} id={a.id} />}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                  <Link href={`/workenv/tasks/${a.id}/print`} className="flex min-h-12 items-center text-sm font-semibold text-brand-text underline">{m.printAssignment}</Link>
                  {admin && <EndButton m={m} id={a.id} />}
                </div>
              </li>
            ))}
          </ul>
        )}
        {admin && (
          <details className="rounded-2xl bg-surface-2 px-4">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {m.newAssignment}</summary>
            <AssignmentForm m={m} people={data.people} tasks={options.map((t) => ({ key: t.key, label: t.label[lang] }))} today={todayIso(now)} me={user.name} />
          </details>
        )}
      </section>

      {ended.length > 0 && (
        <section aria-labelledby="we-ended-title" className="card flex flex-col gap-2 p-6">
          <h2 id="we-ended-title" className="h2">{m.tasksEnded}</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {ended.map((a) => (
              <li key={a.id}>
                <b className="font-semibold">{a.assigneeName}</b> · {fmt(m.assignmentLine, { role: a.assigneeRole, area: a.area, day: formatDay(a.validFrom, now, lang) })} · {stateLabel(a)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
