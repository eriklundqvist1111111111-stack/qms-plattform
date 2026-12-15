/** Det brandskyddet hakar in i grunden: översikten, menyn, Året, påminnelserna, guiden, ändringsloggen och demon. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { fromIso, toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { formatDay } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import type { TodoItem } from "@/core/overview";
import { withUnit } from "@/core/scope";
import { PACKS } from "@/packs/registry";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { fireContent } from "./content-for";
import { DEFAULT_CONTENT } from "./defaults";
import { messages } from "./messages";
import { duration, filled, trainingDue } from "./rules";
import { demo } from "./setup";
import { fireDates, warnDaysFor } from "./store";

const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Texten för en punkt vid en övning, i vilket paket som helst (en nyckel betyder samma sak i alla). */
function drillLabel(key: string, lang: Lang): string {
  for (const c of [DEFAULT_CONTENT, ...PACKS.flatMap((p) => (p.content.fire ? [p.content.fire] : []))]) {
    const d = c.drill.find((x) => x.key === key);
    if (d) return d.label[lang];
  }
  return key;
}

/** Meningen och fälten i ändringsloggen för modulens två tabeller. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const day = (v: unknown) => (typeof v === "string" ? v.slice(0, 10) : undefined);
  switch (entry.tableName) {
    case "FireInfo": {
      const owners: Record<string, string> = { own: m.ownerOwn, landlord: m.ownerLandlord, shared: m.ownerShared };
      return {
        title: entry.operation === "INSERT" ? m.auditInfoSet : m.auditInfoChanged,
        labels: { owner: m.fieldOwner, ownerNote: m.fieldOwnerNote, landlord: m.fieldLandlord, leadName: m.fieldLeadName, equipment: m.fieldEquipment, assembly: m.fieldAssembly, rules: m.fieldRules, trainingAt: m.fieldTrainingAt, trainingNote: m.fieldTrainingNote },
        hidden: ["updatedAt"],
        show: (field, value) => (field === "owner" ? owners[s(value)] : field === "trainingAt" ? day(value) : undefined),
      };
    }
    case "FireDrill":
      return {
        title: m.auditDrill,
        labels: { heldAt: m.fieldHeldAt, people: m.fieldPeople, seconds: m.fieldSeconds, scenario: m.fieldScenario, checks: m.fieldChecks, wentWell: m.fieldWentWell, improve: m.fieldImprove, nextAt: m.fieldNextAt },
        hidden: ["doneById", "doneByName"],
        show: (field, value) =>
          field === "heldAt" || field === "nextAt" ? day(value)
          : field === "seconds" && typeof value === "number" ? duration(value, m)
          : field === "checks" && Array.isArray(value) ? value.map((k) => drillLabel(String(k), lang)).join(", ") || "–"
          : undefined,
      };
    default:
      return null;
  }
}

export const hooks: ModuleHooks = {
  /** En övning eller utbildning som skulle ha gjorts brådskar. */
  async todo({ user, lang, now }) {
    const m = messages[lang];
    const dates = await withUnit(user.unitId, async () => fireDates(await warnDaysFor(user.unitId)));
    const out: TodoItem[] = [];
    const late = (iso: string) => fmt(m.todoLateText, { day: formatDay(fromIso(iso), now, lang) });
    if (dates.drill?.kind === "late") out.push({ key: "fire-drill", title: m.todoDrillLate, text: late(dates.drill.nextAt), href: "/fire/drills", urgent: true });
    if (dates.training?.kind === "late") out.push({ key: "fire-training", title: m.todoTrainingLate, text: late(dates.training.nextAt), href: "/fire#training", urgent: true });
    return out;
  },

  async badge({ user, lang }) {
    const m = messages[lang];
    const dates = await withUnit(user.unitId, async () => fireDates(await warnDaysFor(user.unitId)));
    const late = [dates.drill, dates.training].filter((x) => x?.kind === "late").length;
    return late ? { count: late, label: m.badgeLate, hot: true } : null;
  },

  /** Nästa övning och nästa utbildning i Året, när båda modulerna är på. */
  async scheduled({ user, lang }) {
    const m = messages[lang];
    const dates = await withUnit(user.unitId, async () => fireDates(await warnDaysFor(user.unitId)));
    const items = [
      ...(dates.drill ? [{ key: "fire-drill", name: m.yearDrill, detail: m.everyYear, owner: null, nextAt: dates.drill.nextAt, href: "/fire/drills" }] : []),
      ...(dates.training ? [{ key: "fire-training", name: m.yearTraining, detail: m.every3Years, owner: null, nextAt: dates.training.nextAt, href: "/fire#training" }] : []),
    ];
    return items.length ? { title: m.yearTitle, items } : null;
  },

  /** Samma två datum till påminnelserna. De har ingen egen ansvarig, så de kommer i veckans sammanfattning. */
  async due(lang) {
    const m = messages[lang];
    const [info, drill] = await Promise.all([prisma.fireInfo.findFirst({ select: { trainingAt: true } }), prisma.fireDrill.findFirst({ orderBy: [{ heldAt: "desc" }, { createdAt: "desc" }], select: { nextAt: true } })]);
    return [
      ...(drill ? [{ key: "fire-drill", ownerId: null, title: m.yearDrill, due: toIso(drill.nextAt), source: m.title }] : []),
      ...(info?.trainingAt ? [{ key: "fire-training", ownerId: null, title: m.yearTraining, due: trainingDue(toIso(info.trainingAt)), source: m.title }] : []),
    ];
  },

  audit,

  /**
   * Guiden kan se att ansvaret är bestämt, att reglerna är skrivna, och att personalen har övat eller
   * utbildats de senaste tre åren.
   */
  async facts() {
    const [info, drill] = await Promise.all([prisma.fireInfo.findFirst(), prisma.fireDrill.findFirst({ orderBy: { heldAt: "desc" }, select: { heldAt: true } })]);
    const done = filled(info);
    const today = todayIso();
    const recent = (d: Date | null | undefined) => !!d && trainingDue(toIso(d)) >= today;
    return [...(done.responsibility ? ["fire.responsibility"] : []), ...(done.rules ? ["fire.rules"] : []), ...(recent(info?.trainingAt) || recent(drill?.heldAt) ? ["fire.practice"] : [])];
  },

  /** Underlaget till kravlistorna: ansvaret, reglerna, och att personalen har övat eller utbildats. */
  async evidence({ lang }) {
    const m = messages[lang];
    const [info, drill] = await Promise.all([prisma.fireInfo.findFirst(), prisma.fireDrill.findFirst({ orderBy: { heldAt: "desc" }, select: { heldAt: true } })]);
    const done = filled(info);
    const today = todayIso();
    const recent = (d: Date | null | undefined) => !!d && trainingDue(toIso(d)) >= today;
    return [
      done.responsibility ? ev("fire.responsibility", "ok", m.evRespOk, "/fire") : ev("fire.responsibility", "missing", m.evRespNone, "/fire"),
      done.rules ? ev("fire.rules", "ok", m.evRulesOk, "/fire") : ev("fire.rules", "missing", m.evRulesNone, "/fire"),
      recent(info?.trainingAt) || recent(drill?.heldAt) ? ev("fire.practice", "ok", m.evPracticeOk, "/fire/drills") : ev("fire.practice", "missing", m.evPracticeNone, "/fire/drills"),
    ];
  },

  /** Revisionsmappen: så har vi det, och övningarna som hölls under perioden. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const [info, drills] = await Promise.all([prisma.fireInfo.findFirst(), prisma.fireDrill.findMany({ where: { heldAt: exportRange(ctx) }, orderBy: { heldAt: "asc" } })]);
    const done = filled(info);
    const total = fireContent(ctx.pack).drill.length;
    const owner = info?.owner === "own" ? m.ownerLineOwn : info?.owner === "landlord" ? m.ownerLineLandlord : m.ownerLineShared;
    const part = (title: string, text: string) => [title, exportDay(info?.updatedAt), null, text];
    return [{
      name: m.exFile,
      columns: exportColumns(m.exCols, [34, 13, 26, 90]),
      rows: [
        ...(info && done.responsibility ? [part(m.secResponsibility, [owner, info.ownerNote, info.landlord, info.leadName].filter(Boolean).join(" "))] : []),
        ...(info && done.equipment ? [part(m.secEquipment, info.equipment)] : []),
        ...(info && done.assembly ? [part(m.secAssembly, info.assembly)] : []),
        ...(info && done.rules ? [part(m.secRules, info.rules)] : []),
        ...(info?.trainingAt ? [[m.exTraining, info.trainingAt, null, info.trainingNote || null]] : []),
        ...drills.map((d) => [
          m.exDrill, d.heldAt, d.doneByName || null,
          [fmt(m.exDrillDetail, { people: d.people, ok: d.checks.length, total }), d.seconds === null ? "" : `${duration(d.seconds, m)}.`, d.scenario, d.wentWell, d.improve].filter(Boolean).join(" "),
        ]),
      ],
    }];
  },

  demo,
};
