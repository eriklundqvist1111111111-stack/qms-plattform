/** Det modulen hakar in i grunden: underlaget om handlingsplanen och ledningens genomgång, Året, ändringsloggen och demon. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { fromIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { withUnit } from "@/core/scope";
import { warnDaysFor } from "@/core/unit-store";
import { prisma } from "@/core/db";
import { fmt, MESSAGES, type Lang } from "@/core/i18n";
import { PACKS } from "@/packs/registry";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { MODULES } from "../registry";
import { requirements, type RequirementList } from "./content";
import { DEFAULT_CONTENT } from "./defaults";
import { messages } from "./messages";
import { canSeeReview, nextReview, readPoints, reviewDue } from "./review";
import { statusLabel, type Status } from "./rules";
import { demo } from "./setup";
import { lastReviewDay } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Listan och kravet bakom nycklarna, i vilket paket som helst (en nyckel betyder samma sak i alla). */
function find(listKey: string, reqKey: string): { list: RequirementList; ref: string } | null {
  for (const c of [DEFAULT_CONTENT, ...PACKS.flatMap((p) => (p.content.compliance ? [p.content.compliance] : []))]) {
    const list = c.lists.find((l) => l.key === listKey);
    const req = list && requirements(list).find((r) => r.key === reqKey);
    if (list && req) return { list, ref: req.ref };
  }
  return null;
}

/** Listans namn, i vilket paket som helst. */
function listName(key: string, lang: Lang): string {
  for (const c of [DEFAULT_CONTENT, ...PACKS.flatMap((p) => (p.content.compliance ? [p.content.compliance] : []))]) {
    const list = c.lists.find((l) => l.key === key);
    if (list) return list.name[lang];
  }
  return key;
}

/** Meningen och fälten i ändringsloggen för de egna bedömningarna och valet av listor. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  if (entry.tableName === "ComplianceSettings") {
    return { title: m.auditLists, labels: { lists: m.fieldLists }, show: (field, value) => (field === "lists" && Array.isArray(value) ? value.map((k) => listName(String(k), lang)).join("; ") || "–" : undefined) };
  }
  if (entry.tableName === "ManagementReview") {
    const r = obj(entry.operation === "DELETE" ? entry.oldData : entry.newData);
    const day = s(r.heldAt).slice(0, 10);
    return {
      title: fmt(entry.operation === "DELETE" ? m.auditReviewRemoved : m.auditReview, { day }),
      labels: { attendees: m.fieldAttendees, conclusion: m.fieldConclusion, points: m.fieldPoints },
      hidden: ["heldAt", "doneById", "doneByName", "createdAt"],
      show: (field, value) => {
        if (field !== "points") return undefined;
        const points = readPoints(value);
        return fmt(m.auditPoints, { points: points.length, decisions: points.reduce((n, p) => n + p.decisions.length, 0) });
      },
    };
  }
  if (entry.tableName !== "RequirementJudgement") return null;
  const r = obj(entry.operation === "DELETE" ? entry.oldData : entry.newData);
  const hit = find(s(r.listKey), s(r.reqKey));
  const who = { ref: hit?.ref ?? s(r.reqKey), list: hit?.list.name[lang] ?? s(r.listKey) };
  return {
    title: entry.operation === "DELETE" ? fmt(m.auditRemoved, who) : fmt(m.auditJudged, { ...who, status: statusLabel(s(r.status) as Status, m).toLowerCase() }),
    labels: { status: m.fieldStatus, note: m.fieldNote, judgedByName: m.fieldBy },
    hidden: ["listKey", "reqKey", "judgedById", "judgedAt"],
    show: (field, value) => (field === "status" && value ? statusLabel(s(value) as Status, m) : undefined),
  };
}

export const hooks: ModuleHooks = {
  /**
   * Handlingsplanen som underlag: den hör till grunden, som inte har några krokar, så modulen svarar för
   * den. Försenade åtgärder ska ses över.
   */
  async evidence({ lang }) {
    const m = messages[lang];
    const [open, late, done] = await Promise.all([
      prisma.action.count({ where: { doneAt: null } }),
      prisma.action.count({ where: { doneAt: null, dueDate: { lt: fromIso(todayIso()) } } }),
      prisma.action.count({ where: { doneAt: { gte: new Date(Date.now() - 365 * 86_400_000) } } }),
    ]);
    const held = await lastReviewDay();
    const today = todayIso();
    const day = (iso: string) => formatDay(fromIso(iso), new Date(), lang);
    return [
      late ? ev("compliance.plan", "review", fmt(m.evPlanLate, { open, late }), "/plan?show=late") : ev("compliance.plan", "ok", fmt(m.evPlanOk, { open, done }), "/plan"),
      // Ledningens genomgång: gjord det senaste året, för länge sedan eller aldrig.
      !held
        ? ev("compliance.review", "missing", m.evReviewNone, "/compliance/review")
        : nextReview(held) >= today
          ? ev("compliance.review", "ok", fmt(m.evReviewOk, { day: day(held), next: day(nextReview(held)) }), "/compliance/review")
          : ev("compliance.review", "review", fmt(m.evReviewOld, { day: day(held) }), "/compliance/review"),
    ];
  },

  /** En försenad genomgång står överst på översikten, för dem som läser protokollet. Den första tjatar appen inte om. */
  async todo({ user, lang, now }) {
    if (!canSeeReview(user.role)) return [];
    const m = messages[lang];
    const state = await withUnit(user.unitId, async () => {
      const held = await lastReviewDay();
      return held ? reviewDue(held, todayIso(now), await warnDaysFor(user.unitId)) : null;
    });
    if (state?.kind !== "late") return [];
    return [{ key: "compliance-review", title: m.todoReview, text: fmt(m.todoReviewText, { day: formatDay(fromIso(state.nextAt), now, lang) }), href: "/compliance/review", urgent: true }];
  },

  /** Nästa genomgång står i Året, när den första är gjord. */
  async scheduled({ user, lang }) {
    const m = messages[lang];
    const held = await withUnit(user.unitId, () => lastReviewDay());
    if (!held) return null;
    return { title: m.yearTitle, items: [{ key: "compliance-review", name: m.review, detail: m.everyYear, owner: null, nextAt: nextReview(held), href: "/compliance/review" }] };
  },

  async due(lang) {
    const m = messages[lang];
    const held = await lastReviewDay();
    return held ? [{ key: "compliance-review", ownerId: null, title: m.review, due: nextReview(held), source: m.title }] : [];
  },

  /** Till Kom igång-guiden: ledningens genomgång är gjord det senaste året. */
  async facts() {
    const held = await lastReviewDay();
    return held && nextReview(held) >= todayIso() ? ["compliance.reviewed"] : [];
  },

  /**
   * Revisionsmappen: handlingsplanen, som hör till grunden, och ledningens genomgångar under perioden. I
   * handlingsplanen: det som är öppet, och det som lades in eller blev klart under perioden. Varifrån en
   * åtgärd kom står med modulens namn.
   */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const words = MESSAGES[ctx.lang].audit;
    const range = exportRange(ctx);
    const actions = await prisma.action.findMany({
      where: { OR: [{ doneAt: null }, { doneAt: range }, { createdAt: range }] },
      orderBy: { createdAt: "asc" },
      include: { responsible: { select: { name: true } }, doneBy: { select: { name: true } } },
    });
    const from = (source: string) => (source === "manual" ? words.valueManual : source === "guide" ? words.valueGuide : (MODULES.find((x) => x.key === source)?.name[ctx.lang] ?? source));
    const reviews = await prisma.managementReview.findMany({ where: { heldAt: range }, orderBy: [{ heldAt: "asc" }, { createdAt: "asc" }] });
    return [
      {
        name: m.exPlan,
        columns: exportColumns(m.exPlanCols, [50, 50, 24, 22, 13, 13, 44, 22, 13]),
        rows: actions.map((a) => [a.title, a.why || null, from(a.source), a.responsible?.name ?? null, exportDay(a.dueDate), exportDay(a.doneAt), a.doneComment || null, a.doneBy?.name ?? null, exportDay(a.createdAt)]),
      },
      // Ledningens genomgång: en rad för varje punkt i protokollet, och en för slutsatsen.
      {
        name: m.exReview,
        columns: exportColumns(m.exReviewCols, [13, 40, 32, 70, 70, 60, 22]),
        rows: reviews.flatMap((r) => [
          ...readPoints(r.points).map((p) => [r.heldAt, r.attendees, p.title, p.figures.join(" ") || null, p.note || null, p.decisions.map((d) => d.title).join("; ") || null, r.doneByName || null]),
          [r.heldAt, r.attendees, m.conclusion, null, r.conclusion, null, r.doneByName || null],
        ]),
      },
    ];
  },

  audit,

  demo,
};
