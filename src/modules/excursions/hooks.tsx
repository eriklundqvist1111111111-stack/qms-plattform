/** Det modulen hakar in i grunden: översikten, menyn, guiden, kravlistorna, revisionsmappen och ändringsloggen. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { formatDay, formatStamp } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import { canWrite } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { excursionsContent } from "./content-for";
import { DEFAULT_CONTENT } from "./defaults";
import { messages } from "./messages";
import { perAdult } from "./rules";
import { counts, excursionsBetween, loadOngoing, loadSites } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Meningen och fälten i ändringsloggen. Mobilens nyckel och det som bockades av visas inte. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  if (entry.tableName === "Excursion") {
    const r = op === "DELETE" ? o : n;
    const site = s(r.siteName);
    const title =
      op === "INSERT" ? fmt(m.auditStarted, { site, children: s(r.children) })
      : op === "DELETE" ? fmt(m.auditRemoved, { site })
      : !o.returnedAt && n.returnedAt ? fmt(m.auditReturned, { site, returned: s(n.returnedChildren), children: s(n.children) })
      : fmt(m.auditChanged, { site });
    return {
      title,
      labels: { siteName: m.fieldSite, children: m.fieldChildren, adults: m.fieldAdults, leaderName: m.fieldLeader, returnedChildren: m.fieldReturned, note: m.fieldNote },
      hidden: ["siteId", "leaderId", "source", "phoneKeyHash", "checks", "startedAt", "returnedAt", "returnedByName"],
    };
  }
  if (entry.tableName === "ExcursionSite") {
    const name = s((op === "DELETE" ? o : n).name);
    // Ändringsloggen vet inte vilket paket företaget har: riskernas namn slås upp i modulens eget innehåll.
    const hazard = (key: unknown) => DEFAULT_CONTENT.hazards.find((h) => h.key === key)?.label[lang] ?? s(key);
    return {
      title: fmt(op === "INSERT" ? m.auditSiteAdded : op === "DELETE" ? m.auditSiteRemoved : m.auditSiteChanged, { name }),
      labels: { name: m.fieldName, hazards: m.fieldHazards, measures: m.fieldMeasures },
      show: (field, value) => (field === "hazards" && Array.isArray(value) ? value.map(hazard).join(", ") : undefined),
    };
  }
  if (entry.tableName === "ExcursionSetup") {
    return { title: m.auditSetup, labels: { checks: m.fieldChecks }, show: (field, value) => (field === "checks" && Array.isArray(value) ? value.join(", ") : undefined) };
  }
  return null;
}

export const hooks: ModuleHooks = {
  /**
   * En utflykt som pågår står överst, så att ingen glömmer att räkna in barnen. En som började en tidigare
   * dag och inte är avslutad brådskar. Högst två rader, de äldsta först.
   */
  async todo({ user, lang, now }) {
    if (!canWrite(user.role)) return [];
    const m = messages[lang];
    const ongoing = await withUnit(user.unitId, () => loadOngoing(now));
    return ongoing.slice(0, 2).map((e) => ({
      key: `excursion-${e.id}`,
      title: fmt(e.overdue ? m.todoOverdue : m.todoOngoing, { site: e.siteName }),
      text: e.overdue ? fmt(m.todoOverdueText, { day: formatDay(e.startedAt, now, lang) }) : fmt(m.todoOngoingText, { children: e.children }),
      href: `/excursions/${e.id}`,
      urgent: e.overdue,
    }));
  },

  /** Siffran i menyn: utflykter som pågår. */
  async badge({ user, lang, now }) {
    const n = await withUnit(user.unitId, () => counts(now, now));
    return n.ongoing ? { count: n.ongoing, label: messages[lang].badge, hot: n.overdue > 0 } : null;
  },

  /** Guiden kan se att det finns utflyktsmål med riskerna genomgångna. */
  async facts() {
    return (await counts(new Date())).sites > 0 ? ["excursions.sites"] : [];
  },

  audit,

  /** Underlaget till kravlistorna: att riskerna på utflyktsmålen är genomgångna, och att barnen räknas in. */
  async evidence({ lang }) {
    const m = messages[lang];
    const now = new Date();
    const n = await counts(new Date(now.getTime() - 365 * 86_400_000), now);
    if (n.sites === 0) return [ev("excursions.routine", "missing", m.evNone, "/excursions")];
    if (n.overdue > 0) return [ev("excursions.routine", "review", m.evOverdue, "/excursions")];
    return [ev("excursions.routine", "ok", fmt(m.evOk, { sites: n.sites, n: n.excursions }), "/excursions")];
  },

  /** Revisionsmappen: utflykterna under perioden, och utflyktsmålen som de är i dag. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const [list, sites] = await Promise.all([excursionsBetween(exportRange(ctx)), loadSites()]);
    const hazards = excursionsContent(ctx.pack).hazards;
    const clock = (d: Date | null) => (d ? formatStamp(d).slice(11) : null);
    return [
      {
        name: m.exFile,
        columns: exportColumns(m.exCols, [14, 28, 8, 8, 14, 10, 10, 16, 50, 26]),
        rows: list.map((e) => [exportDay(e.startedAt), e.siteName, e.children, e.adults, perAdult(e.children, e.adults, ctx.lang), clock(e.startedAt), clock(e.returnedAt), e.returnedChildren, e.note || null, e.leaderShown || null]),
      },
      {
        name: m.exFileSites,
        columns: exportColumns(m.exColsSites, [28, 60, 90]),
        rows: sites.map((x) => [x.name, x.hazards.map((k) => hazards.find((h) => h.key === k)?.label[ctx.lang] ?? k).join("; ") || null, x.measures || null]),
      },
    ];
  },
};
