/** Det riskmodulen hakar in i grunden: översikten, menyn, Året, påminnelserna, guiden, ändringsloggen och demon. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { fromIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { formatDay } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { anyRiskQuestion, riskAreas } from "./areas";
import { messages } from "./messages";
import { answerLabel, levelLabel, levelOf, nextReview, riskScore, type Answer } from "./rules";
import { demo } from "./setup";
import { riskState, warnDaysFor } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Meningen och fälten i ändringsloggen för modulens två tabeller. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const r = op === "DELETE" ? o : n;
  const labels = { answer: m.fieldAnswer, probability: m.fieldProbability, consequence: m.fieldConsequence, note: m.fieldNote, high: m.fieldHigh, medium: m.fieldMedium, low: m.fieldLow };
  switch (entry.tableName) {
    case "Risk": {
      const own = !r.questionKey;
      const name = own ? s(r.title) : (anyRiskQuestion(s(r.questionKey))?.text[lang] ?? s(r.questionKey));
      const title =
        op === "INSERT" ? (own ? fmt(m.auditOwnAdded, { title: name }) : fmt(m.auditAnswered, { answer: answerLabel(s(r.answer) as Answer, m), question: name }))
        : op === "DELETE" ? fmt(own ? m.auditOwnRemoved : m.auditRemoved, { title: name, question: name })
        : fmt(m.auditChanged, { question: name });
      const scale = (words: string[]) => (v: unknown) => (typeof v === "number" && words[v - 1] ? `${v} (${words[v - 1]!.toLowerCase()})` : undefined);
      const p = scale([m.p1, m.p2, m.p3]);
      const c = scale([m.c1, m.c2, m.c3]);
      return {
        title, labels,
        // Svaret står redan i meningen när en fråga besvaras första gången.
        hidden: ["questionKey", "title", "answeredById", "updatedAt", ...(op === "INSERT" && !own ? ["answer"] : [])],
        show: (field, value) => (field === "answer" && typeof value === "string" ? answerLabel(value as Answer, m) : field === "probability" ? p(value) : field === "consequence" ? c(value) : undefined),
      };
    }
    case "RiskReview":
      return { title: m.auditReview, labels: { ...labels, note: m.fieldReviewNote }, hidden: ["doneAt", "doneById", "doneByName"] };
    default:
      return null;
  }
}

export const hooks: ModuleHooks = {
  /** En försenad genomgång brådskar. En påbörjad bedömning som aldrig blivit klar står kvar tills den är genomgången. */
  async todo({ user, lang, now }) {
    const m = messages[lang];
    const state = await withUnit(user.unitId, async () => riskState(riskAreas(user.pack), await warnDaysFor(user.unitId)));
    if (state.review) {
      if (state.review.kind !== "late") return [];
      return [{ key: "risks-review", title: m.todoLate, text: fmt(m.todoLateText, { day: formatDay(fromIso(state.review.nextAt), now, lang) }), href: "/risks", urgent: true }];
    }
    if (!state.started) return [];
    return [state.left > 0 ? { key: "risks-continue", title: m.todoContinue, text: fmt(m.todoContinueText, { n: state.left }), href: "/risks", urgent: false } : { key: "risks-ready", title: m.todoReady, text: m.todoReadyText, href: "/risks#review", urgent: false }];
  },

  async badge({ user, lang }) {
    const m = messages[lang];
    const state = await withUnit(user.unitId, async () => riskState(riskAreas(user.pack), await warnDaysFor(user.unitId)));
    return state.review?.kind === "late" ? { count: 1, label: m.badgeLate, hot: true } : null;
  },

  /** Nästa genomgång i Året, när båda modulerna är på. */
  async scheduled({ user, lang }) {
    const m = messages[lang];
    const state = await withUnit(user.unitId, async () => riskState(riskAreas(user.pack), await warnDaysFor(user.unitId)));
    if (!state.review) return null;
    return { title: m.yearTitle, items: [{ key: "risks-review", name: m.yearName, detail: m.everyYear, owner: null, nextAt: state.review.nextAt, href: "/risks" }] };
  },

  /** Nästa genomgång till påminnelserna. Den har ingen egen ansvarig, så den kommer i veckans sammanfattning. */
  async due(lang) {
    const m = messages[lang];
    const last = await prisma.riskReview.findFirst({ orderBy: { doneAt: "desc" }, select: { doneAt: true } });
    return last ? [{ key: "risks-review", ownerId: null, title: m.yearName, due: nextReview(todayIso(last.doneAt)), source: m.title }] : [];
  },

  /**
   * Riskerna som andra modulers rader kan hänvisa till, t.ex. en avvikelse: de som är funna (svaret Nej på en fråga) och de
   * egna. Namnet är frågan i paketet, eller den egna riskens rubrik.
   */
  async references(lang) {
    const m = messages[lang];
    const rows = await prisma.risk.findMany({ where: { answer: "NO" }, select: { id: true, title: true, questionKey: true } });
    const items = rows
      .map((r) => ({ id: r.id, name: r.title ?? (r.questionKey ? anyRiskQuestion(r.questionKey)?.text[lang] : undefined) ?? "" }))
      .filter((r) => r.name)
      .sort((a, b) => a.name.localeCompare(b.name, lang));
    return { title: m.refTitle, label: m.refLabel, none: m.refNone, items, href: "/risks", ask: m.refAsk, open: m.refOpen };
  },

  audit,

  /** Guiden kan se om riskbedömningen är genomgången det senaste året. */
  async facts() {
    const last = await prisma.riskReview.findFirst({ orderBy: { doneAt: "desc" }, select: { doneAt: true } });
    return last && nextReview(todayIso(last.doneAt)) >= todayIso() ? ["risks.done"] : [];
  },

  /** Underlaget till kravlistorna: att riskerna är bedömda skriftligt, och att bedömningen hålls aktuell. */
  async evidence({ lang, warnDays, pack }) {
    const m = messages[lang];
    const s = await riskState(riskAreas(pack), warnDays);
    const key = "risks.assessment";
    if (!s.review) return [s.started ? ev(key, "review", fmt(m.evStarted, { left: s.left }), "/risks") : ev(key, "missing", m.evNone, "/risks")];
    return [s.review.kind === "late" ? ev(key, "review", m.evOld, "/risks") : ev(key, "ok", m.evOk, "/risks")];
  },

  /** Revisionsmappen: riskerna som de står nu, och genomgångarna som gjordes under perioden. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const [risks, reviews] = await Promise.all([
      prisma.risk.findMany({ orderBy: { createdAt: "asc" }, include: { answeredBy: { select: { name: true } } } }),
      prisma.riskReview.findMany({ where: { doneAt: exportRange(ctx) }, orderBy: { doneAt: "asc" } }),
    ]);
    return [
      {
        name: m.exFile,
        columns: exportColumns(m.exCols, [60, 16, 13, 13, 11, 10, 50, 22, 13]),
        rows: risks.map((r) => {
          const level = levelOf(r);
          return [(r.questionKey ? anyRiskQuestion(r.questionKey)?.text[ctx.lang] : null) ?? r.title ?? r.questionKey, answerLabel(r.answer as Answer, m), r.probability, r.consequence, riskScore(r.probability, r.consequence), level ? levelLabel(level, m) : null, r.note || null, r.answeredBy?.name ?? null, exportDay(r.updatedAt)];
        }),
      },
      { name: m.exFileReviews, columns: exportColumns(m.exColsReviews, [13, 22, 9, 9, 9, 60]), rows: reviews.map((r) => [exportDay(r.doneAt), r.doneByName || null, r.high, r.medium, r.low, r.note || null]) },
    ];
  },

  demo,
};
