import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { fromIso, toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { dayKey, formatDay, formatStamp } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isExtended } from "@/core/levels";
import { availableModules, isModuleOn } from "@/core/modules";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { referencesFor, subjectsFor } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";
import { sortByKey } from "@/modules/reports/content-for";
import { messages } from "@/modules/reports/messages";
import { AV_NEEDS, avState, causeCategoryLabel, eventTypeLabel, excerpt, isInvestigated, isLate, isRecurring, isSimilar, MAX_WHYS, RECURRING_DAYS, REF_NEEDS, SIMILAR_MONTHS, kindLabel, SEVERITY_DAYS, severityLabel, severityTone, statusLabel, statusTone, stepsFrom, todoState, type Status } from "@/modules/reports/rules";
import { reportSettings } from "@/modules/reports/store";
import { privacyFor } from "@/packs/privacy-for";
import { ActionForm, AvReportForm, ClassifyForm, CloseForm, DismissForm, FollowUpForm, InvestigateForm, ReferenceForm, DeleteForm, FixForm, FixLinkForm, ReopenButton, SeriousButtons, SubjectForm, TakeForm, TodoList } from "../forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Ett ärende: rapporten med bilder, läget, nästa steg och åtgärderna i handlingsplanen. */
export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("reports");
  const m = messages[user.lang];
  const { id } = await params;
  const data = await withUnit(user.unitId, async () => {
    const report = await prisma.report.findFirst({
      where: { id },
      include: { responsible: { select: { name: true } }, fixedBy: { select: { name: true } }, closedBy: { select: { name: true } }, photos: { select: { id: true }, orderBy: { createdAt: "asc" } } },
    });
    if (!report) return null;
    return {
      report,
      settings: await reportSettings(),
      actions: await prisma.action.findMany({ where: { source: "reports", sourceKey: id }, select: { id: true, title: true, doneAt: true, dueDate: true, responsible: { select: { name: true } } }, orderBy: { createdAt: "asc" } }),
      people: await prisma.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
      // Det ärendet kan gälla i andra påslagna moduler, t.ex. leverantörerna.
      subjects: await subjectsFor(user, "reports", user.lang),
      // Nivån Utökad: det ärendet kan hänvisa till (riskerna), och de liknande ärendena det senaste året.
      refs: isExtended(user, "reports") ? await referencesFor(user, "reports", user.lang) : [],
      others: isExtended(user, "reports")
        ? await prisma.report.findMany({
            where: { id: { not: id }, dismissedAt: null, createdAt: { gte: new Date(report.createdAt.getTime() - SIMILAR_MONTHS * 31 * 86_400_000) } },
            select: { id: true, number: true, text: true, status: true, createdAt: true, eventType: true, placeId: true, subjectKind: true, subjectId: true, refKind: true, refId: true, causeCategory: true },
            orderBy: { createdAt: "desc" }, take: 500,
          })
        : [],
    };
  });
  if (!data) notFound();
  const { report, settings, actions, people, subjects, refs, others } = data;
  const similar = others.filter((o) => isSimilar(report, o));
  const recurring = isRecurring(report.createdAt, similar.map((o) => o.createdAt));
  const recentSimilar = similar.filter((o) => Math.abs(o.createdAt.getTime() - report.createdAt.getTime()) <= RECURRING_DAYS * 86_400_000).length + 1;
  // Det ärendet gäller visas bara när den modulen är på. Namnet är det som gällde när det valdes.
  const subjectGroup = subjects.find((g) => g.kind === report.subjectKind);
  const choices = subjects.filter((g) => g.items.length > 0 || g.kind === report.subjectKind);
  // Har företaget valt det ska en annan person än den som åtgärdade kontrollera och stänga.
  const mustBeOther = settings.verifyByOther && report.fixedById === user.id;
  const linkUntil = report.fixTokenHash && report.fixLinkUntil && report.fixLinkUntil > new Date() ? dayKey(report.fixLinkUntil) : null;
  const status = report.status as Status;
  const steps = canWrite(user.role) ? stepsFrom(status) : [];
  // Nivån Utökad (docs/avvikelser.md): klassning, dag då ärendet ska vara klart, och Avfärda.
  const extended = isExtended(user, "reports");
  const classified = report.eventType !== "";
  const late = isLate(report, todayIso());
  const dismissed = report.dismissedAt !== null;
  // Ett oklassat ärende ska klassas innan något annat görs med det.
  const mustClassify = extended && !classified && status !== "DONE" && canWrite(user.role);
  // Del 2: utredningen med Varför?, och uppföljningen efter åtgärden.
  const investigated = isInvestigated(report);
  const today = todayIso();
  const followDay = report.followUpAt ? toIso(report.followUpAt) : null;
  // Arbetsmiljöverket: bara för avvikelser, och bara när modulen Arbetsmiljö är på.
  // Paketets sort, om ärendet har en: namnet, det som ska göras efteråt, och om Arbetsmiljöverket gäller.
  const sort = sortByKey(report.kind);
  // Paketets spärr mot namn (i en förskola: barns namn) gäller också det som skrivs när ärendet åtgärdas.
  const privacy = privacyFor(user.pack, user.lang);
  const todo = (sort?.todo ?? []).map((t) => ({ key: t.key, label: t.label[user.lang], hint: t.hint?.[user.lang] ?? "" }));
  const todoNow = todoState(todo, report.todoDone);
  const av = isModuleOn(MODULES, user, AV_NEEDS) ? avState(report, sort?.av ?? true) : "none";
  const facts: [string, string][] = [
    ...(report.kind === "complaint" ? ([[m.fieldKind, kindLabel(report.kind, m)], [m.customer, report.customer], [m.orderNo, report.orderNo || "–"]] as [string, string][]) : []),
    ...(sort ? ([[m.sortField, sort.short[user.lang]]] as [string, string][]) : []),
    [m.colPlace, report.placeName || m.noPlace],
    ...(subjectGroup && report.subjectName ? ([[subjectGroup.label, report.subjectName]] as [string, string][]) : []),
    [m.reportedBy, report.reporterName || m.unknownReporter],
    [m.cameIn, formatStamp(report.createdAt)],
    [m.howItCame, report.source === "qr" ? m.viaQr : m.viaApp],
    // Klassningen visas när den finns, också om företaget har gått tillbaka till nivån Enkel.
    ...(classified ? ([[m.eventType, eventTypeLabel(report.eventType, m)], [m.severity, severityLabel(report.severity, m)]] as [string, string][]) : []),
    ...(report.dueDate ? ([[m.dueDate, toIso(report.dueDate)]] as [string, string][]) : []),
    ...(followDay && status === "VERIFY" ? ([[m.followUpAt, followDay]] as [string, string][]) : []),
    // Hänvisningen visas när modulen den pekar på är på.
    ...(report.refName && refs.some((g) => g.kind === report.refKind) ? ([[refs.find((g) => g.kind === report.refKind)!.label, report.refName]] as [string, string][]) : []),
  ];

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={fmt(m.caseNo, { n: report.number })} summary={excerpt(report.text, 140)}>
        <Link href="/reports" className="btn-on-fade">{m.back}</Link>
        {sort?.paper && <PrintButton label={m.print} />}
      </Hero>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="rep-report-title" className="card flex min-w-0 flex-[999_1_420px] flex-col gap-4 p-6">
          <h2 id="rep-report-title" className="h2">{m.theReport}</h2>
          <p className="text-lg leading-7 break-words whitespace-pre-line">{report.text}</p>
          {report.photos.length > 0 && (
            <ul className="flex flex-wrap gap-3">
              {report.photos.map((p, i) => (
                <li key={p.id}>
                  <a href={`/reports/photo/${p.id}`} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/reports/photo/${p.id}`} alt={fmt(m.photoAlt, { n: i + 1 })} loading="lazy" className="size-32 rounded-2xl border border-line object-cover sm:size-40" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
            {facts.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="min-w-0 font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
          {canWrite(user.role) && choices.length > 0 && (
            <details className="rounded-2xl bg-surface-2 px-4">
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.subjectTitle}</summary>
              <SubjectForm m={m} id={report.id} groups={choices} chosen={report.subjectKind ? `${report.subjectKind}:${report.subjectId}` : ""} />
            </details>
          )}
        </section>

        <section aria-labelledby="rep-state-title" className="bg-soft-card flex min-w-0 flex-[1_1_280px] flex-col gap-3 rounded-2xl p-6">
          <h2 id="rep-state-title" className="h2 text-brand-deep">{m.state}</h2>
          <div className="flex flex-wrap gap-2">
            <Chip tone={dismissed ? "neutral" : statusTone(status)}>{dismissed ? m.dismissed : extended && status === "VERIFY" ? m.statusFollowUp : statusLabel(status, m)}</Chip>
            {classified && <Chip tone={severityTone(report.severity)}>{eventTypeLabel(report.eventType, m)} · {severityLabel(report.severity, m)}</Chip>}
            {extended && !classified && status !== "DONE" && <Chip tone="warn">{m.notClassified}</Chip>}
            {late && <Chip tone="danger">{m.late}</Chip>}
            {recurring && <Chip tone="warn">{m.recurring}</Chip>}
          </div>
          {report.dueDate && status !== "DONE" && <p className="text-sm"><span className="text-muted">{m.dueDate}:</span> <b className="font-semibold">{toIso(report.dueDate)}</b></p>}
          {dismissed && <p className="text-sm">{fmt(m.dismissedLine, { date: dayKey(report.dismissedAt!), reason: report.dismissReason })}</p>}
          <p className="text-sm"><span className="text-muted">{m.responsible}:</span> <b className="font-semibold">{report.responsible?.name ?? m.noResponsible}</b></p>
          {report.fixedAt && (
            <p className="text-sm text-muted">
              {report.fixedByName ? fmt(m.fixedByLink, { name: report.fixedByName, date: dayKey(report.fixedAt) }) : fmt(m.fixedBy, { name: report.fixedBy?.name ?? m.someone, date: dayKey(report.fixedAt) })}
            </p>
          )}
          {report.closedAt && <p className="text-sm text-muted">{fmt(m.closedBy, { name: report.closedBy?.name ?? m.someone, date: dayKey(report.closedAt) })}</p>}
        </section>
      </div>

      {todo.length > 0 && (
        <section aria-labelledby="rep-todo-title" className="no-print card flex flex-col gap-2 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="rep-todo-title" className="h2">{m.todoTitle}</h2>
            <Chip tone={todoNow.complete ? "ok" : "warn"}>{fmt(m.todoCount, { done: todoNow.done, total: todoNow.total })}</Chip>
          </div>
          <p className="text-sm text-muted">{m.todoLead}</p>
          <TodoList id={report.id} items={todo} done={report.todoDone} canEdit={canWrite(user.role)} />
        </section>
      )}

      {/* Bara på pappret: rader för det som aldrig skrivs i appen. */}
      {sort?.paper && (
        <section aria-hidden="true" className="hidden flex-col gap-4 pt-6 print:flex">
          <p className="font-semibold">{m.printNames}</p>
          {[m.printName, m.printId, m.printGuardian].map((line) => <p key={line} className="border-b border-line pb-6">{line}</p>)}
        </section>
      )}

      {av !== "none" && (
        <section aria-labelledby="rep-av-title" className={`flex flex-col gap-3 rounded-2xl p-6 ${av === "serious" ? "bg-danger-bg" : "card"}`}>
          <h2 id="rep-av-title" className="h2">{m.avTitle}</h2>
          {av === "unassessed" && (
            <>
              <p className="font-semibold">{m.avQuestion}</p>
              <p className="max-w-[75ch] text-sm text-muted">{m.avHelp}</p>
              {canWrite(user.role) && <SeriousButtons m={m} id={report.id} assessed={false} />}
            </>
          )}
          {av === "serious" && (
            <>
              <p className="font-semibold text-danger">{m.avSeriousTitle}</p>
              <p><a href="https://anmalarbetsskada.se" target="_blank" rel="noreferrer" className="font-semibold text-brand-text underline">{m.avLink}</a></p>
              {canWrite(user.role) && <div className="rounded-2xl bg-card p-4"><AvReportForm m={m} id={report.id} today={todayIso()} /></div>}
            </>
          )}
          {av === "reported" && (
            <>
              <div><Chip tone="ok">{fmt(m.avReported, { day: formatDay(fromIso(toIso(report.avReportedAt!)), new Date(), user.lang) })}</Chip></div>
              {report.avReference && <p className="text-sm">{fmt(m.avReferenceLine, { ref: report.avReference })}</p>}
            </>
          )}
          {av === "not" && <p>{m.avNot}</p>}
          {av !== "unassessed" && canWrite(user.role) && <SeriousButtons m={m} id={report.id} assessed />}
        </section>
      )}

      {/* Nivån Utökad: det ärendet hänvisar till i en annan modul, t.ex. en risk i riskregistret. */}
      {extended && refs.map((g) => {
        const linked = report.refKind === g.kind && report.refId !== "";
        const form = <ReferenceForm m={m} id={report.id} kind={g.kind} label={g.label} none={g.none} items={g.items} chosen={linked ? report.refId : ""} />;
        return (
          <section key={g.kind} aria-labelledby={`rep-ref-title-${g.kind}`} className="card flex flex-col gap-3 p-6">
            <h2 id={`rep-ref-title-${g.kind}`} className="h2">{g.title}</h2>
            {linked ? (
              <>
                <p><span className="text-sm text-muted">{g.label}:</span> <b className="font-semibold">{report.refName}</b></p>
                <p className="max-w-[75ch]">{g.ask}</p>
                <div><Link href={g.href} className="btn-secondary">{g.open}</Link></div>
                {canWrite(user.role) && (
                  <details className="no-print rounded-2xl bg-surface-2 px-4">
                    <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.refChange}</summary>
                    <div className="pb-4">{form}</div>
                  </details>
                )}
              </>
            ) : g.items.length === 0 ? (
              <p className="text-muted">{m.refNoItems} <Link href={g.href} className="font-semibold text-brand-text underline">{g.open}</Link></p>
            ) : canWrite(user.role) ? (
              <>
                <p className="text-sm text-muted">{m.refLead}</p>
                <div className="no-print">{form}</div>
              </>
            ) : (
              <p className="text-muted">{g.none}</p>
            )}
          </section>
        );
      })}
      {/* Risker är inte påslagen: en rad om att kopplingen finns. */}
      {extended && refs.length === 0 && availableModules(MODULES, user).some((mod) => mod.key === REF_NEEDS) && !isModuleOn(MODULES, user, REF_NEEDS) && (
        <p className="no-print card p-6 text-sm text-muted">{m.refOff}</p>
      )}

      {/* Nivån Utökad: liknande ärenden det senaste året, och om det här är återkommande. */}
      {extended && classified && (
        <section aria-labelledby="rep-similar-title" className="card flex flex-col gap-3 p-6">
          <h2 id="rep-similar-title" className="h2">{m.similarTitle}</h2>
          <p className="max-w-[75ch] text-sm text-muted">{m.similarLead}</p>
          {recurring && <p className="rounded-2xl bg-warn-bg px-4 py-3 font-semibold text-warn">{fmt(m.recurringLine, { n: recentSimilar, days: RECURRING_DAYS })}</p>}
          {similar.length === 0 ? (
            <p className="text-muted">{m.similarNone}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {similar.slice(0, 8).map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <Link href={`/reports/${o.id}`} className="min-w-0 flex-1 basis-56 font-semibold break-words hover:underline">{fmt(m.caseNo, { n: o.number })}: {excerpt(o.text, 70)}</Link>
                  <span className="text-sm text-muted">{dayKey(o.createdAt)}</span>
                  <Chip tone={statusTone(o.status as Status)}>{statusLabel(o.status as Status, m)}</Chip>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Nivån Utökad: utredningen, med svaren på Varför? i ordning. */}
      {report.whys.length > 0 && (
        <section aria-labelledby="rep-inv-title" className="card flex flex-col gap-3 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="rep-inv-title" className="h2">{m.investigationTitle}</h2>
            {report.causeCategory && <Chip tone="neutral">{causeCategoryLabel(report.causeCategory, m)}</Chip>}
          </div>
          <ol className="flex flex-col gap-2">
            {report.whys.map((why, i) => (
              <li key={i} className="flex flex-col">
                <span className="text-sm text-muted">{i === 0 ? m.whyFirst : fmt(m.whyNext, { n: i + 1 })}{i === report.whys.length - 1 ? ` · ${m.rootCause}` : ""}</span>
                <span className="min-w-0 break-words whitespace-pre-line">{why}</span>
              </li>
            ))}
          </ol>
          {report.followUpTries > 0 && <p className="rounded-2xl bg-warn-bg px-4 py-3 font-semibold text-warn">{fmt(m.followUpFailedLine, { n: report.followUpTries, note: report.followUpNote })}</p>}
        </section>
      )}

      {(report.cause || report.fix || report.verifyNote) && (
        <section aria-labelledby="rep-done-title" className="card flex flex-col gap-3 p-6">
          <h2 id="rep-done-title" className="h2">{m.fixTitle}</h2>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[max-content_1fr]">
            {([[m.cause, report.cause], [m.fix, report.fix], [m.verifyNote, report.verifyNote]] as const).filter(([, v]) => v).map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="min-w-0 break-words whitespace-pre-line">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {mustClassify && (
        <section aria-labelledby="rep-classify-title" className="no-print card flex flex-col gap-3 p-6">
          <h2 id="rep-classify-title" className="h2">{m.classifyTitle}</h2>
          <p className="max-w-[75ch] text-sm text-muted">{status === "NEW" ? m.classifyHelp : m.classifyHelpLater}</p>
          <ClassifyForm m={m} id={report.id} people={people} me={user.id} withResponsible={status === "NEW"} current={{ eventType: report.kind === "complaint" ? "complaint" : "", severity: "" }} days={SEVERITY_DAYS} />
        </section>
      )}

      {steps.includes("take") && status === "NEW" && !extended && (
        <section aria-labelledby="rep-take-title" className="no-print card flex flex-col gap-3 p-6">
          <h2 id="rep-take-title" className="h2">{m.takeTitle}</h2>
          <p className="text-sm text-muted">{m.takeHelp}</p>
          <TakeForm m={m} id={report.id} people={people} me={user.id} current={null} />
          <details className="border-t border-line pt-1">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.linkTitle}</summary>
            <FixLinkForm m={m} id={report.id} until={linkUntil} />
          </details>
        </section>
      )}

      {steps.includes("fix") && !mustClassify && (
        <section aria-labelledby="rep-fix-title" className="no-print card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-1">
            <h2 id="rep-fix-title" className="h2">{extended ? m.investigateTitle : m.markFixed}</h2>
            <p className="max-w-[75ch] text-sm text-muted">{extended ? m.investigateHelp : m.fixHelp}</p>
          </div>
          {extended
            ? <InvestigateForm m={m} id={report.id} whys={report.whys} causeCategory={report.causeCategory} fix={report.fix} withFix max={MAX_WHYS} privacy={privacy} />
            : <FixForm m={m} id={report.id} cause={report.cause} fix={report.fix} privacy={privacy} />}
          <details className="border-t border-line pt-1">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.changeResponsible}</summary>
            <TakeForm m={m} id={report.id} people={people} me={user.id} current={report.responsibleId} />
          </details>
          <details className="border-t border-line pt-1">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.linkTitle}</summary>
            <FixLinkForm m={m} id={report.id} until={linkUntil} />
          </details>
        </section>
      )}

      {/* Nivån Utökad: ett ärende som åtgärdades via en länk innan det hann utredas. */}
      {extended && steps.includes("close") && !mustClassify && !investigated && (
        <section aria-labelledby="rep-invonly-title" className="no-print card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-1">
            <h2 id="rep-invonly-title" className="h2">{m.investigateOnlyTitle}</h2>
            <p className="max-w-[75ch] text-sm text-muted">{m.investigateOnlyHelp}</p>
          </div>
          <InvestigateForm m={m} id={report.id} whys={report.whys} causeCategory={report.causeCategory} fix="" withFix={false} max={MAX_WHYS} privacy={privacy} />
        </section>
      )}

      {extended && steps.includes("close") && !mustClassify && investigated && (
        <section aria-labelledby="rep-follow-title" className="no-print card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-1">
            <h2 id="rep-follow-title" className="h2">{m.followUpTitle}</h2>
            <p className="text-sm text-muted">{m.followUpHelp}</p>
            {followDay && <p className={followDay <= today ? "font-semibold" : "text-sm text-muted"}>{fmt(followDay <= today ? m.followUpDueNow : m.followUpPlanned, { day: followDay })}</p>}
          </div>
          {mustBeOther ? <p className="rounded-2xl bg-info-bg px-4 py-3 font-semibold text-info">{m.otherMustClose}</p> : <FollowUpForm m={m} id={report.id} privacy={privacy} />}
        </section>
      )}

      {!extended && steps.includes("close") && !mustClassify && (
        <section aria-labelledby="rep-close-title" className="no-print card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-1">
            <h2 id="rep-close-title" className="h2">{m.verifyTitle}</h2>
            <p className="text-sm text-muted">{m.verifyHelp}</p>
          </div>
          {mustBeOther ? <p className="rounded-2xl bg-info-bg px-4 py-3 font-semibold text-info">{m.otherMustClose}</p> : <CloseForm m={m} id={report.id} needsCause={!report.cause} privacy={privacy} />}
        </section>
      )}

      {/* Nivån Utökad: ändra klassningen, eller avfärda något som inte var en avvikelse. */}
      {extended && status !== "DONE" && canWrite(user.role) && (classified || isAdmin(user.role)) && (
        <section aria-label={m.extendedTools} className="no-print card flex flex-col gap-1 p-6">
          {classified && (
            <details>
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.reclassify}</summary>
              <div className="pb-4"><ClassifyForm m={m} id={report.id} people={people} me={user.id} withResponsible={false} current={{ eventType: report.eventType, severity: report.severity }} days={SEVERITY_DAYS} /></div>
            </details>
          )}
          {isAdmin(user.role) && (
            <details className={classified ? "border-t border-line pt-1" : ""}>
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.dismissTitle}</summary>
              <DismissForm m={m} id={report.id} />
            </details>
          )}
        </section>
      )}

      <section aria-labelledby="rep-actions-title" className="card flex flex-col gap-3 p-6">
        <div className="flex flex-col gap-1">
          <h2 id="rep-actions-title" className="h2">{m.actionsTitle}</h2>
          <p className="text-sm text-muted">{m.actionsHelp}</p>
        </div>
        {actions.length === 0 ? (
          <p className="text-sm text-muted">{m.actionsNone}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {actions.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <Link href={`/plan#a-${a.id}`} className="min-w-0 flex-1 basis-56 font-semibold break-words hover:underline">{a.title}</Link>
                <span className="text-sm text-muted">{a.responsible?.name ?? m.noResponsible}{a.dueDate ? ` · ${dayKey(a.dueDate)}` : ""}</span>
                <Chip tone={a.doneAt ? "ok" : "brand"}>{a.doneAt ? m.actionDone : m.actionOpen}</Chip>
              </li>
            ))}
          </ul>
        )}
        {canWrite(user.role) && (
          <details className="no-print rounded-2xl bg-surface-2 px-4">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {m.actionAdd}</summary>
            <ActionForm m={m} id={report.id} people={people} privacy={privacy} />
          </details>
        )}
      </section>

      {steps.includes("reopen") && (
        <section className="no-print card p-6">
          <ReopenButton m={m} id={report.id} />
        </section>
      )}

      {isAdmin(user.role) && (
        <section className="no-print card p-6">
          <details>
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-danger">{m.remove}</summary>
            <DeleteForm m={m} id={report.id} />
          </details>
        </section>
      )}
    </>
  );
}
