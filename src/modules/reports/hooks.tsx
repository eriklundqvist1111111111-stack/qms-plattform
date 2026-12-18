/** Det avvikelsemodulen hakar in i grunden: översikten, menyn, ändringsloggen och demon. */
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { dayKey, formatDay } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import { prisma } from "@/core/db";
import { fromIso, toIso, todayIso } from "@/core/dates";
import { isExtended } from "@/core/levels";
import { isModuleOn } from "@/core/modules";
import { withUnit } from "@/core/scope";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { MODULES } from "../registry";
import { sortByKey } from "./content-for";
import { messages } from "./messages";
import { createReport } from "./report-write";
import { purgeReports, restoreReport, trashedReports } from "./trash";
import { AV_NEEDS, causeCategoryLabel, eventTypeLabel, excerpt, kindLabel, severityLabel, statusLabel, statusTone, STATUSES, type Status } from "./rules";
import { demo } from "./setup";
import { reportCounts, reportRows } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Meningen och fälten i ändringsloggen för ärenden. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  if (entry.tableName === "ReportSettings") return { title: m.auditSettings, labels: { verifyByOther: m.verifyByOther } };
  if (entry.tableName !== "Report") return null;
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const r = op === "DELETE" ? o : n;
  const ctx = obj(entry.context);
  const no = s(r.number);
  const moved = op === "UPDATE" && o.status !== n.status;
  const title =
    op === "INSERT" ? fmt(m.auditReported, { n: no })
    : op === "DELETE" ? fmt(o.deletedAt ? m.auditPurged : m.auditRemoved, { n: no })
    : !o.deletedAt && n.deletedAt ? fmt(m.auditRemoved, { n: no })
    : o.deletedAt && !n.deletedAt ? fmt(m.auditRestored, { n: no })
    : !moved && o.fixLink === false && n.fixLink === true ? fmt(m.auditLinkCreated, { n: no })
    : !moved && o.fixLink === true && n.fixLink === false ? fmt(m.auditLinkRemoved, { n: no })
    : !moved && !o.eventType && n.eventType ? fmt(m.auditClassified, { n: no })
    : !moved && JSON.stringify(o.whys ?? []) !== JSON.stringify(n.whys ?? []) ? fmt(m.auditInvestigated, { n: no })
    : moved && o.status === "VERIFY" && n.status === "ONGOING" && Number(n.followUpTries ?? 0) > Number(o.followUpTries ?? 0) ? fmt(m.auditFollowUpFailed, { n: no })
    : !moved ? fmt(m.auditChanged, { n: no })
    : n.status === "DONE" && n.dismissedAt ? fmt(m.auditDismissed, { n: no })
    : o.status === "NEW" && n.eventType ? fmt(m.auditClassified, { n: no })
    : n.status === "VERIFY" ? fmt(m.auditFixed, { n: no })
    : n.status === "DONE" ? fmt(m.auditClosed, { n: no })
    : o.status === "NEW" ? fmt(m.auditTaken, { n: no })
    : fmt(m.auditReopened, { n: no });
  return {
    title,
    labels: {
      text: m.text, placeName: m.colPlace, reporterName: m.reportedBy, status: m.colStatus, source: m.fieldSource, responsible: m.responsible,
      kind: m.fieldKind, todoDone: m.fieldTodo, customer: m.customer, orderNo: m.orderNo, fixedByName: m.fieldFixedByName, fixLink: m.fieldFixLink, fixLinkUntil: m.fieldFixLinkUntil,
      cause: m.cause, fix: m.fix, verifyNote: m.verifyNote, fixedBy: m.fieldFixedBy, fixedAt: m.fieldFixedAt, closedBy: m.fieldClosedBy, closedAt: m.fieldClosedAt,
      serious: m.fieldSerious, avReportedAt: m.fieldAvReportedAt, avReference: m.fieldAvReference, subjectName: m.fieldSubject,
      eventType: m.eventType, severity: m.severity, dueDate: m.dueDate, classifiedAt: m.fieldClassifiedAt, dismissedAt: m.fieldDismissedAt, dismissReason: m.dismissReason,
      refName: m.fieldRef, whys: m.fieldWhys, causeCategory: m.causeCategory, followUpAt: m.followUpAt, followUpNote: m.followUpNoteNo, followUpTries: m.fieldFollowUpTries,
    },
    // Om ärendet har en länk visas bara när det ändras, inte på varje nytt ärende.
    hidden: ["number", "clientId", "placeId", "responsibleId", "fixedById", "closedById", "updatedAt", "subjectKind", "subjectId", "refKind", "refId", ...(op === "UPDATE" ? [] : ["fixLink"])],
    before: op === "UPDATE" ? { responsible: ctx.oldResponsible } : { responsible: ctx.responsible },
    after: { responsible: ctx.responsible, fixedBy: n.fixedById ? ctx.fixedBy : undefined, closedBy: n.closedById ? ctx.closedBy : undefined },
    show: (field, value) => {
      if (field === "status" && (STATUSES as readonly string[]).includes(s(value))) return statusLabel(value as Status, m);
      if (field === "source" && value) return value === "qr" ? m.viaQr : m.viaApp;
      if (field === "kind" && value) return kindLabel(s(value), m, sortByKey(s(value))?.short[lang]);
      if (field === "todoDone" && Array.isArray(value)) return value.map((k) => sortByKey(s(r.kind))?.todo.find((t) => t.key === k)?.label[lang] ?? s(k)).join("; ") || "–";
      if (field === "fixLink" && typeof value === "boolean") return value ? m.yes : m.no;
      if (field === "avReportedAt" && typeof value === "string") return value.slice(0, 10);
      if (field === "eventType" && value) return eventTypeLabel(s(value), m) || undefined;
      if (field === "severity" && value) return severityLabel(s(value), m) || undefined;
      if (field === "dueDate" && typeof value === "string") return value.slice(0, 10);
      if (field === "followUpAt" && typeof value === "string") return value.slice(0, 10);
      if (field === "causeCategory" && value) return causeCategoryLabel(s(value), m) || undefined;
      if (field === "whys" && Array.isArray(value)) return value.map((w, i) => `${i + 1}. ${s(w)}`).join(" ") || "–";
      return undefined;
    },
  };
}

export const hooks: ModuleHooks = {
  /** Nya ärenden som ingen har tagit hand om. De brådskar inte som något försenat, men ska synas. */
  async todo({ user, lang }) {
    const m = messages[lang];
    // Bedömt som allvarligt men inte anmält till Arbetsmiljöverket: det brådskar. Bara när Arbetsmiljö är på.
    const serious = isModuleOn(MODULES, user, AV_NEEDS) ? await withUnit(user.unitId, () => prisma.report.findMany({ where: { serious: true, avReportedAt: null, kind: { not: "complaint" } }, select: { id: true, number: true }, orderBy: { createdAt: "asc" }, take: 3 })) : [];
    const av = serious.map((r) => ({ key: `report-av-${r.id}`, title: fmt(m.todoAv, { n: r.number }), text: m.todoAvText, href: `/reports/${r.id}`, urgent: true }));
    // Nivån Utökad: ärenden vars dag har gått. De brådskar.
    const today = todayIso();
    const late = isExtended(user, "reports")
      ? await withUnit(user.unitId, () => prisma.report.findMany({ where: { status: { not: "DONE" }, dueDate: { lt: fromIso(today) } }, select: { id: true, number: true, dueDate: true }, orderBy: { dueDate: "asc" }, take: 20 }))
      : [];
    if (late.length === 1) av.push({ key: `report-late-${late[0]!.id}`, title: fmt(m.todoLateOne, { n: late[0]!.number }), text: fmt(m.todoLateText, { day: toIso(late[0]!.dueDate!) }), href: `/reports/${late[0]!.id}`, urgent: true });
    if (late.length > 1) av.push({ key: "reports-late", title: fmt(m.todoLateMany, { n: late.length }), text: fmt(m.todoLateText, { day: toIso(late[0]!.dueDate!) }), href: "/reports", urgent: true });
    // ... och ärenden där det är dags att se om åtgärden fungerade.
    const follow = isExtended(user, "reports")
      ? await withUnit(user.unitId, () => prisma.report.findMany({ where: { status: "VERIFY", followUpAt: { lte: fromIso(today) } }, select: { id: true, number: true, followUpAt: true }, orderBy: { followUpAt: "asc" }, take: 20 }))
      : [];
    if (follow.length === 1) av.push({ key: `report-follow-${follow[0]!.id}`, title: fmt(m.todoFollowOne, { n: follow[0]!.number }), text: fmt(m.todoFollowText, { day: toIso(follow[0]!.followUpAt!) }), href: `/reports/${follow[0]!.id}`, urgent: false });
    if (follow.length > 1) av.push({ key: "reports-follow", title: fmt(m.todoFollowMany, { n: follow.length }), text: fmt(m.todoFollowText, { day: toIso(follow[0]!.followUpAt!) }), href: "/reports?status=verify", urgent: false });
    const rows = await withUnit(user.unitId, () => reportRows("NEW", 20));
    const first = rows[0];
    if (!first) return av;
    if (rows.length === 1) return [...av, { key: `report-${first.id}`, title: m.todoOne, text: excerpt(first.text, 80), href: `/reports/${first.id}`, urgent: false }];
    return [...av, { key: "reports-new", title: fmt(m.todoMany, { n: rows.length }), text: excerpt(first.text, 80), href: "/reports?status=new", urgent: false }];
  },

  async badge({ user, lang }) {
    const fresh = (await withUnit(user.unitId, () => reportCounts())).NEW;
    return fresh ? { count: fresh, label: messages[lang].badgeNew, hot: true } : null;
  },

  /** Öppna avvikelser på översikten: de nya först, högst fem rader. */
  async section({ user, lang, now }) {
    const m = messages[lang];
    const rows = (await withUnit(user.unitId, () => reportRows("open", 50))).slice(0, 5);
    return (
      <section aria-labelledby="reports-open" className="card flex min-w-0 flex-col gap-4 p-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="reports-open" className="h2">{m.sectionTitle}</h2>
          <Link href="/reports" className="text-sm font-semibold text-brand-text underline hover:text-brand-deep">{m.showAll}</Link>
        </div>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">{m.sectionEmpty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm leading-5 md:min-w-[560px]">
              <thead>
                <tr className="bg-fade-soft text-left text-brand-deep">
                  <th className="rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.colCase}</th>
                  <th className="hidden px-2 py-2.5 font-semibold md:table-cell md:px-3">{m.colResponsible}</th>
                  <th className="px-2 py-2.5 font-semibold md:px-3">{m.colCame}</th>
                  <th className="rounded-r-xl px-2 py-2.5 font-semibold md:px-3">{m.colStatus}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-line first:border-t-0">
                    <td className="px-2 py-3.5 md:px-3">
                      <Link href={`/reports/${r.id}`} className="block font-semibold hover:underline">{excerpt(r.text, 70)}</Link>
                      <small className="text-xs text-muted">{fmt(m.caseNo, { n: r.number })}{r.placeName ? ` · ${r.placeName}` : ""}</small>
                      <small className="block text-xs text-muted md:hidden">{r.responsible ?? m.noResponsible}</small>
                    </td>
                    <td className="hidden px-2 py-3.5 md:table-cell md:px-3">{r.responsible ?? m.noResponsible}</td>
                    <td className="px-2 py-3.5 whitespace-nowrap md:px-3">{formatDay(r.createdAt, now, lang)}</td>
                    <td className="px-2 py-3.5 md:px-3"><Chip tone={statusTone(r.status)}>{statusLabel(r.status, m)}</Chip></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  },

  /** En brist från en annan modul (t.ex. en kontroll) blir ett ärende här. */
  async receiveIssue(db, issue, lang) {
    const report = await createReport(db, issue);
    return { kind: "reports", id: report.id, label: fmt(messages[lang].caseNo, { n: report.number }) };
  },

  /** Ärendena som gäller något i en annan modul, t.ex. en leverantör. De senaste först. */
  async linked(kind, lang) {
    const m = messages[lang];
    // Ärendena som gäller något i modulen, och de som hänvisar dit (t.ex. till en risk).
    const found = await prisma.report.findMany({ where: { OR: [{ subjectKind: kind, subjectId: { not: "" } }, { refKind: kind, refId: { not: "" } }] }, select: { id: true, number: true, text: true, status: true, subjectKind: true, subjectId: true, refId: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 500 });
    const rows = found.map((r) => ({ ...r, subjectId: r.subjectKind === kind && r.subjectId ? r.subjectId : r.refId }));
    return {
      title: m.linkedTitle, empty: m.linkedEmpty,
      add: { label: m.linkedAdd, href: (subjectId) => `/reports/new?subject=${kind}:${subjectId}` },
      rows: rows.map((r) => ({ subjectId: r.subjectId, id: r.id, title: fmt(m.caseNo, { n: r.number }), detail: excerpt(r.text, 80), href: `/reports/${r.id}`, day: dayKey(r.createdAt), open: r.status !== "DONE" })),
    };
  },

  audit,

  /** Underlaget till kravlistorna: att händelser rapporteras, tas om hand och anmäls, och kundernas reklamationer. */
  async evidence({ lang }) {
    const m = messages[lang];
    const since = new Date(Date.now() - 365 * 86_400_000);
    const complaint = { kind: "complaint" };
    const [total, year, fresh, open, serious, cYear, cFresh, cOpen] = await Promise.all([
      prisma.report.count(),
      prisma.report.count({ where: { createdAt: { gte: since } } }),
      prisma.report.count({ where: { status: "NEW" } }),
      prisma.report.count({ where: { status: { not: "DONE" } } }),
      prisma.report.count({ where: { serious: true, avReportedAt: null, kind: { not: "complaint" } } }),
      prisma.report.count({ where: { ...complaint, createdAt: { gte: since } } }),
      prisma.report.count({ where: { ...complaint, status: "NEW" } }),
      prisma.report.count({ where: { ...complaint, status: { not: "DONE" } } }),
    ]);
    const key = "reports.handling";
    const handling =
      serious ? ev(key, "missing", fmt(m.evSerious, { n: serious }), "/reports")
      : total === 0 ? ev(key, "review", m.evNone, "/reports")
      : fresh ? ev(key, "review", fmt(m.evNew, { year, n: fresh }), "/reports?status=new")
      : ev(key, "ok", fmt(m.evOk, { year, open }), "/reports");
    // Kundreklamationerna för sig: en standard frågar efter dem särskilt.
    const complaints =
      cFresh ? ev("reports.complaints", "review", fmt(m.evComplaintsNew, { year: cYear, n: cFresh }), "/reports?status=new")
      : cYear + cOpen === 0 ? ev("reports.complaints", "review", m.evComplaintsNone, "/reports")
      : ev("reports.complaints", "ok", fmt(m.evComplaintsOk, { year: cYear, open: cOpen }), "/reports");
    return [handling, complaints];
  },

  /** Revisionsmappen: ärendena som kom in eller stängdes under perioden. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const range = exportRange(ctx);
    const rows = await prisma.report.findMany({ where: { OR: [{ createdAt: range }, { closedAt: range }] }, orderBy: { number: "asc" }, include: { responsible: { select: { name: true } } } });
    return [{
      name: m.exFile,
      columns: exportColumns(m.exCols, [8, 13, 18, 22, 18, 60, 16, 22, 40, 40, 40, 13, 28, 12, 18, 20, 14, 13, 13, 40, 26, 60, 13, 14, 40]),
      rows: rows.map((r) => [
        r.number, exportDay(r.createdAt), kindLabel(r.kind, m, sortByKey(r.kind)?.short[ctx.lang]), r.customer || null, r.placeName || null, r.text, statusLabel(r.status as Status, m), r.responsible?.name ?? null,
        r.cause || null, r.fix || null, r.verifyNote || null, exportDay(r.closedAt), r.subjectName || null, r.serious === null ? null : r.serious ? m.yes : m.no, r.avReportedAt,
        // Nivån Utökad. Tomt för ärenden som inte är klassade.
        eventTypeLabel(r.eventType, m) || null, severityLabel(r.severity, m) || null, r.dueDate, exportDay(r.dismissedAt), r.dismissReason || null,
        causeCategoryLabel(r.causeCategory, m) || null, r.whys.length ? r.whys.map((w, i) => `${i + 1}. ${w}`).join("\n") : null, r.followUpAt, r.followUpTries || null, r.refName || null,
      ]),
    }];
  },

  /** Papperskorgen: ärendena som är borttagna, med sina åtgärder. */
  trash: {
    list: (lang) => trashedReports((n) => fmt(messages[lang].caseNo, { n })),
    restore: restoreReport,
    purge: purgeReports,
  },

  demo,
};
