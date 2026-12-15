/** Det modulen hakar in i grunden: översikten, menyn, Året, påminnelserna, guiden, kravlistorna, revisionsmappen och ändringsloggen. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { fromIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import type { TodoItem } from "@/core/overview";
import { isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { abuseContent } from "./content-for";
import { messages } from "./messages";
import { partText, stageLabel, stageTodo } from "./rules";
import { casesBetween, countSince, loadCases, loadPlan, openCounts, planStatus, warnDaysFor } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/**
 * Meningen och fälten i ändringsloggen. Texterna om vad som har hänt visas aldrig där: loggen läses av fler
 * än den ansvariga, och kommer med i revisionsmappen. Bara vad som gjordes med ärendet, och när.
 */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const day = (v: unknown) => (typeof v === "string" ? v.slice(0, 10) : undefined);
  if (entry.tableName === "AbuseCase") {
    const r = op === "DELETE" ? o : n;
    const no = { n: s(r.number) };
    const title =
      op === "INSERT" ? fmt(m.auditReported, no)
      : op === "DELETE" ? fmt(m.auditRemoved, no)
      : !o.closedAt && n.closedAt ? fmt(m.auditClosed, no)
      : !o.investigatedAt && n.investigatedAt ? fmt(m.auditInvestigated, no)
      : !o.principalAt && n.principalAt ? fmt(m.auditPrincipal, no)
      : o.serious === false && n.serious === true ? fmt(m.auditEscalated, no)
      : fmt(m.auditChanged, no);
    return {
      title,
      labels: { serious: m.fieldSerious, byStaff: m.fieldByStaff, principalAt: m.fieldPrincipalAt, found: m.fieldFound, investigatedAt: m.fieldInvestigatedAt, closedAt: m.fieldClosedAt },
      hidden: ["number", "text", "handled", "investigation", "measures", "followUp", "placeId", "placeName", "reporterId", "reporterName", "source", "clientId", "dueFrom", "closedById", "closedByName"],
      show: (field, value) => (field === "principalAt" || field === "investigatedAt" || field === "closedAt" ? day(value) : field === "found" ? (value === "yes" ? m.yes : value === "no" ? m.no : undefined) : undefined),
    };
  }
  if (entry.tableName === "AbusePlan") {
    return {
      title: !o.adoptedAt && n.adoptedAt ? m.auditPlanAdopted : o.adoptedAt && !n.adoptedAt ? m.auditPlanReopened : m.auditPlanPart,
      labels: { doneParts: m.fieldDoneParts, adoptedAt: m.fieldAdoptedAt, adoptedByName: m.fieldAdoptedBy },
      // Själva texten visas inte i loggen: den är lång, och står i planen.
      hidden: ["content", "adoptedById"],
      show: (field, value) => (field === "adoptedAt" ? day(value) : field === "doneParts" && Array.isArray(value) ? String(value.length) : undefined),
    };
  }
  return null;
}

export const hooks: ModuleHooks = {
  /**
   * Den ansvariga ser vad som ska göras med de öppna ärendena: ett försenat brådskar. Ingen annan ser dem.
   * En plan som skulle ha gjorts om syns för alla som kan skriva.
   */
  async todo({ user, lang, now }) {
    const m = messages[lang];
    const out: TodoItem[] = [];
    const { cases, plan } = await withUnit(user.unitId, async () => ({ cases: isAdmin(user.role) ? await loadCases({}, now) : [], plan: await planStatus(await warnDaysFor(user.unitId)) }));
    const day = (d: Date) => formatDay(d, now, lang);
    if (cases.length === 1) {
      const c = cases[0]!;
      out.push({ key: `abuse-${c.id}`, title: fmt(m.todoCase, { n: c.number, todo: stageTodo(c.stage, m) }), text: c.due ? fmt(c.late ? m.dueLate : m.dueLine, { day: day(c.due) }) : stageLabel(c.stage, m), href: `/abuse/${c.id}`, urgent: c.late });
    }
    if (cases.length > 1) out.push({ key: "abuse-cases", title: fmt(m.todoCases, { n: cases.length }), text: fmt(m.todoCasesText, { list: cases.map((c) => c.number).sort((a, b) => a - b).join(", ") }), href: "/abuse", urgent: cases.some((c) => c.late) });
    if (plan.kind === "late") out.push({ key: "abuse-plan", title: m.todoPlanLate, text: fmt(m.todoPlanLateText, { day: formatDay(fromIso(plan.nextAt), now, lang) }), href: "/abuse/plan", urgent: false });
    return out;
  },

  /** Siffran i menyn, för den ansvariga: öppna ärenden. */
  async badge({ user, lang, now }) {
    if (!isAdmin(user.role)) return null;
    const n = await withUnit(user.unitId, () => openCounts(now));
    return n.n ? { count: n.n, label: messages[lang].badgeOpen, hot: n.late > 0 } : null;
  },

  /** Nästa års plan i Året, när båda modulerna är på. */
  async scheduled({ user, lang }) {
    const m = messages[lang];
    const plan = await withUnit(user.unitId, async () => planStatus(await warnDaysFor(user.unitId)));
    if (plan.kind === "never") return null;
    return { title: m.yearTitle, items: [{ key: "abuse-plan", name: m.yearPlan, detail: m.everyYear, owner: null, nextAt: plan.nextAt, href: "/abuse/plan" }] };
  },

  /** Samma datum till påminnelserna. Bara planens datum: ärendena står aldrig i ett mejl. */
  async due(lang) {
    const m = messages[lang];
    const plan = await planStatus(0);
    return plan.kind === "never" ? [] : [{ key: "abuse-plan", ownerId: null, title: m.yearPlan, due: plan.nextAt, source: m.title }];
  },

  /** Guiden kan se att årets plan är fastställd. */
  async facts() {
    const plan = await planStatus(0);
    return plan.kind === "never" || plan.kind === "late" ? [] : ["abuse.plan"];
  },

  audit,

  /** Underlaget till kravlistorna: att det finns en plan för året, och att det som rapporteras tas om hand i tid. */
  async evidence({ lang, warnDays }) {
    const m = messages[lang];
    const now = new Date();
    const day = (iso: string) => formatDay(fromIso(iso), now, lang);
    const plan = await planStatus(warnDays);
    const planEv = plan.kind === "never" ? ev("abuse.plan", "missing", m.evPlanNever, "/abuse/plan")
      : plan.kind === "late" ? ev("abuse.plan", "review", fmt(m.evPlanLate, { day: day(plan.nextAt) }), "/abuse/plan")
      : ev("abuse.plan", "ok", fmt(m.evPlanOk, { day: day(plan.adoptedAt) }), "/abuse/plan");
    const [open, year] = await Promise.all([openCounts(now), countSince(new Date(now.getTime() - 365 * 86_400_000))]);
    // Inga rapporter är inget fel: det kan betyda att inget har hänt. Kravet får då bedömas för hand.
    const handling = year === 0 && open.n === 0 ? ev("abuse.handling", "review", m.evHandlingNone, "/abuse")
      : open.late ? ev("abuse.handling", "missing", fmt(m.evHandlingLate, { n: year, open: open.n, late: open.late }), "/abuse")
      : ev("abuse.handling", "ok", fmt(m.evHandlingOk, { n: year, open: open.n }), "/abuse");
    return [planEv, handling];
  },

  /**
   * Revisionsmappen: ärendena under perioden som datum och lägen, utan någon text om vad som har hänt, och
   * planen som den är i dag.
   */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const yn = (v: boolean) => (v ? m.yes : m.no);
    const [cases, plan] = await Promise.all([casesBetween(exportRange(ctx)), loadPlan()]);
    const parts = abuseContent(ctx.pack).plan;
    return [
      {
        name: m.exFile,
        columns: exportColumns(m.exCols, [8, 14, 22, 18, 24, 14, 22, 14, 26]),
        rows: cases.map((c) => [c.number, exportDay(c.createdAt), yn(c.serious), yn(c.byStaff), exportDay(c.principalAt), exportDay(c.investigatedAt), c.found === "yes" ? m.yes : c.found === "no" ? m.no : null, exportDay(c.closedAt), c.late ? `${stageLabel(c.stage, m)} (${m.late.toLowerCase()})` : stageLabel(c.stage, m)]),
      },
      { name: m.exFilePlan, columns: exportColumns(m.exColsPlan, [34, 110, 10]), rows: parts.map((p) => [p.title[ctx.lang], partText(plan?.content, p, ctx.lang), yn(plan?.doneParts.includes(p.key) ?? false)]) },
    ];
  },
};
