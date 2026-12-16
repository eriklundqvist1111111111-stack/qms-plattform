/** Det arbetsmiljömodulen hakar in i grunden: översikten, menyn, Året, påminnelserna, guiden, ändringsloggen och demon. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { fromIso, toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { formatDay } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import type { TodoItem } from "@/core/overview";
import { isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { PACKS } from "@/packs/registry";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { DEFAULT_CONTENT } from "./defaults";
import { messages } from "./messages";
import { nextDue, readResults, repKnown, summary } from "./rules";
import { demo } from "./setup";
import { warnDaysFor, workEnvState } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Namnet på en del av policyn eller en uppgift, i vilket paket som helst (en nyckel betyder samma sak i alla). */
function label(kind: "policy" | "tasks", key: string, lang: Lang): string {
  for (const c of [DEFAULT_CONTENT, ...PACKS.flatMap((p) => (p.content.workenv ? [p.content.workenv] : []))]) {
    if (kind === "policy") {
      const part = c.policy.find((x) => x.key === key);
      if (part) return part.title[lang];
    } else {
      const task = c.tasks.find((x) => x.key === key);
      if (task) return task.label[lang];
    }
  }
  return key;
}

/** Meningen och fälten i ändringsloggen för modulens fyra tabeller. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const r = op === "DELETE" ? o : n;
  const list = (kind: "policy" | "tasks") => (v: unknown) => (Array.isArray(v) ? v.map((k) => label(kind, String(k), lang)).join(", ") || "–" : undefined);
  switch (entry.tableName) {
    case "WorkPolicy": {
      const title = op === "INSERT" ? m.auditPolicyStarted : !o.adoptedAt && n.adoptedAt ? m.auditPolicyAdopted : o.adoptedAt && !n.adoptedAt ? m.auditPolicyReopened : m.auditPolicyChanged;
      return {
        title,
        labels: { doneParts: m.fieldDoneParts, adoptedAt: m.fieldAdoptedAt, adoptedByName: m.fieldAdoptedBy },
        // Själva texten visas inte i loggen: den är lång, och står i policyn.
        hidden: ["content", "adoptedById", "updatedAt"],
        show: (field, value) => (field === "doneParts" ? list("policy")(value) : undefined),
      };
    }
    case "SafetyRep": {
      const kinds: Record<string, string> = { own: m.repKindOwn, regional: m.repKindRegional, none: m.repKindNone };
      return { title: op === "INSERT" ? m.auditRepSet : m.auditRepChanged, labels: { kind: m.fieldKind, name: m.fieldName, contact: m.fieldContact }, hidden: ["updatedAt"], show: (field, value) => (field === "kind" ? kinds[s(value)] : undefined) };
    }
    case "TaskAssignment": {
      const name = s(r.assigneeName);
      const title =
        op === "INSERT" ? fmt(m.auditAssigned, { name })
        : !o.acknowledgedAt && n.acknowledgedAt ? fmt(m.auditAcknowledged, { name })
        : !o.endedAt && n.endedAt ? fmt(m.auditEnded, { name })
        : fmt(m.auditAssignmentChanged, { name });
      return {
        title,
        labels: { assigneeRole: m.fieldRole, assignedBy: m.fieldAssignedBy, area: m.fieldArea, tasks: m.fieldTasks, otherTasks: m.fieldOtherTasks, validFrom: m.fieldValidFrom, acknowledgedAt: m.fieldAcknowledgedAt, endedAt: m.fieldEndedAt },
        hidden: ["assigneeId", "assigneeName"],
        show: (field, value) => (field === "tasks" ? list("tasks")(value) : field === "validFrom" && typeof value === "string" ? value.slice(0, 10) : undefined),
      };
    }
    case "AnnualReview":
      return {
        title: m.auditReview,
        labels: { note: m.fieldNote, results: m.fieldResults },
        hidden: ["doneAt", "doneById", "doneByName"],
        show: (field, value) => (field === "results" ? fmt(m.reviewRow, summary(readResults(value))) : undefined),
      };
    default:
      return null;
  }
}

export const hooks: ModuleHooks = {
  /**
   * Den som har fått uppgifter och inte kvitterat ser det. Det som ska göras om varje år brådskar när det
   * är försenat. Den ansvariga ser också vem som inte har kvitterat.
   */
  async todo({ user, lang, now }) {
    const m = messages[lang];
    const state = await withUnit(user.unitId, async () => workEnvState(await warnDaysFor(user.unitId)));
    const out: TodoItem[] = [];
    const day = (iso: string) => formatDay(fromIso(iso), now, lang);
    if (state.waiting.some((a) => a.assigneeId === user.id)) out.push({ key: "workenv-ack", title: m.todoAck, text: m.todoAckText, href: "/workenv/tasks", urgent: false });
    if (state.review?.kind === "late") out.push({ key: "workenv-review", title: m.todoReviewLate, text: fmt(m.todoLateText, { day: day(state.review.nextAt) }), href: "/workenv/review", urgent: true });
    if (state.policy?.kind === "late") out.push({ key: "workenv-policy", title: m.todoPolicyLate, text: fmt(m.todoLateText, { day: day(state.policy.nextAt) }), href: "/workenv/policy", urgent: true });
    const others = state.waiting.filter((a) => a.assigneeId !== user.id);
    if (isAdmin(user.role) && others.length > 0) {
      out.push({ key: "workenv-waiting", title: others.length === 1 ? fmt(m.todoWaitingOne, { name: others[0]!.assigneeName }) : fmt(m.todoWaitingMany, { n: others.length }), text: m.todoWaitingText, href: "/workenv/tasks", urgent: false });
    }
    return out;
  },

  async badge({ user, lang }) {
    const m = messages[lang];
    const state = await withUnit(user.unitId, async () => workEnvState(await warnDaysFor(user.unitId)));
    const late = [state.policy, state.review].filter((x) => x?.kind === "late").length;
    return late ? { count: late, label: m.badgeLate, hot: true } : null;
  },

  /** Policyn och den årliga uppföljningen i Året, när båda modulerna är på. */
  async scheduled({ user, lang }) {
    const m = messages[lang];
    const state = await withUnit(user.unitId, async () => workEnvState(await warnDaysFor(user.unitId)));
    const items = [
      ...(state.policy ? [{ key: "workenv-policy", name: m.yearPolicy, detail: m.everyYear, owner: null, nextAt: state.policy.nextAt, href: "/workenv/policy" }] : []),
      ...(state.review ? [{ key: "workenv-review", name: m.yearReview, detail: m.everyYear, owner: null, nextAt: state.review.nextAt, href: "/workenv/review" }] : []),
    ];
    return items.length ? { title: m.yearTitle, items } : null;
  },

  /** Samma två datum till påminnelserna. De har ingen egen ansvarig, så de kommer i veckans sammanfattning. */
  async due(lang) {
    const m = messages[lang];
    const [policy, review] = await Promise.all([prisma.workPolicy.findFirst({ select: { adoptedAt: true } }), prisma.annualReview.findFirst({ orderBy: { doneAt: "desc" }, select: { doneAt: true } })]);
    return [
      ...(policy?.adoptedAt ? [{ key: "workenv-policy", ownerId: null, title: m.yearPolicy, due: nextDue(todayIso(policy.adoptedAt)), source: m.title }] : []),
      ...(review ? [{ key: "workenv-review", ownerId: null, title: m.yearReview, due: nextDue(todayIso(review.doneAt)), source: m.title }] : []),
    ];
  },

  audit,

  /** Guiden kan se policyn, uppgiftsfördelningen, skyddsombudet och årets uppföljning. */
  async facts() {
    const [policy, tasks, rep, repUsers, review] = await Promise.all([
      prisma.workPolicy.findFirst({ select: { adoptedAt: true } }),
      prisma.taskAssignment.count({ where: { endedAt: null } }),
      prisma.safetyRep.findFirst({ select: { kind: true, name: true } }),
      prisma.user.count({ where: { active: true, role: "SAFETY_REP" } }),
      prisma.annualReview.findFirst({ orderBy: { doneAt: "desc" }, select: { doneAt: true } }),
    ]);
    return [
      ...(policy?.adoptedAt ? ["workenv.policy"] : []),
      ...(tasks > 0 ? ["workenv.tasks"] : []),
      ...(repKnown(rep) || repUsers > 0 ? ["workenv.rep"] : []),
      ...(review && nextDue(todayIso(review.doneAt)) >= todayIso() ? ["workenv.review"] : []),
    ];
  },

  /** Underlaget till kravlistorna: policyn, uppgiftsfördelningen, skyddsombudet och den årliga uppföljningen. */
  async evidence({ lang }) {
    const m = messages[lang];
    const [policy, tasks, rep, repUsers, review] = await Promise.all([
      prisma.workPolicy.findFirst({ select: { adoptedAt: true } }),
      prisma.taskAssignment.count({ where: { endedAt: null } }),
      prisma.safetyRep.findFirst({ select: { kind: true, name: true } }),
      prisma.user.count({ where: { active: true, role: "SAFETY_REP" } }),
      prisma.annualReview.findFirst({ orderBy: { doneAt: "desc" }, select: { doneAt: true } }),
    ]);
    return [
      policy?.adoptedAt ? ev("workenv.policy", "ok", m.evPolicyOk, "/workenv/policy") : ev("workenv.policy", "missing", m.evPolicyNone, "/workenv/policy"),
      tasks > 0 ? ev("workenv.tasks", "ok", fmt(m.evTasksOk, { n: tasks }), "/workenv/tasks") : ev("workenv.tasks", "missing", m.evTasksNone, "/workenv/tasks"),
      repKnown(rep) || repUsers > 0 ? ev("workenv.rep", "ok", m.evRepOk, "/workenv") : ev("workenv.rep", "missing", m.evRepNone, "/workenv"),
      !review ? ev("workenv.review", "missing", m.evReviewNone, "/workenv/review") : nextDue(todayIso(review.doneAt)) >= todayIso() ? ev("workenv.review", "ok", m.evReviewOk, "/workenv/review") : ev("workenv.review", "review", m.evReviewOld, "/workenv/review"),
    ];
  },

  /** Revisionsmappen: policyn, skyddsombudet, uppgiftsfördelningarna och uppföljningarna under perioden. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const range = exportRange(ctx);
    const [policy, rep, tasks, reviews] = await Promise.all([
      prisma.workPolicy.findFirst({ select: { adoptedAt: true, adoptedByName: true } }),
      prisma.safetyRep.findFirst(),
      // De som gäller, och de som avslutades under perioden.
      prisma.taskAssignment.findMany({ where: { OR: [{ endedAt: null }, { endedAt: range }] }, orderBy: { validFrom: "asc" } }),
      prisma.annualReview.findMany({ where: { doneAt: range }, orderBy: { doneAt: "asc" } }),
    ]);
    const day = (d: Date) => toIso(exportDay(d)!);
    return [{
      name: m.exFile,
      columns: exportColumns(m.exCols, [34, 13, 26, 90]),
      rows: [
        ...(policy?.adoptedAt ? [[m.exPolicy, exportDay(policy.adoptedAt), policy.adoptedByName || null, null]] : []),
        ...(rep ? [[m.exRep, exportDay(rep.updatedAt), rep.name || m.exRepNone, rep.contact || null]] : []),
        ...tasks.map((t) => [
          m.exTask, t.validFrom, t.assigneeName,
          [fmt(m.exTaskDetail, { role: t.assigneeRole, area: t.area, n: t.tasks.length + (t.otherTasks ? 1 : 0), by: t.assignedBy }), t.acknowledgedAt ? fmt(m.exTaskAck, { day: day(t.acknowledgedAt) }) : "", t.endedAt ? fmt(m.exTaskEnded, { day: day(t.endedAt) }) : ""].filter(Boolean).join(" "),
        ]),
        ...reviews.map((r) => [m.exReview, exportDay(r.doneAt), r.doneByName || null, [fmt(m.exReviewDetail, summary(readResults(r.results))), r.note].filter(Boolean).join(" ")]),
      ],
    }];
  },

  /**
   * Gemensamma underlag: policyns text. På den andra enheten läggs texten in i de delar som är tomma, och
   * ingen del markeras som klar: enheten går igenom policyn och fastställer den själv. En policy som redan
   * är fastställd där rörs inte.
   */
  share: {
    async read(lang) {
      const policy = await prisma.workPolicy.findFirst({ select: { content: true } });
      const parts = Object.entries((policy?.content ?? {}) as Record<string, string>).filter(([, text]) => typeof text === "string" && text.trim() !== "");
      return parts.length ? { label: messages[lang].shareLabel, detail: fmt(messages[lang].shareDetail, { n: parts.length }), data: Object.fromEntries(parts) } : null;
    },
    async write(db, data) {
      const texts = data as Record<string, string>;
      const policy = await db.workPolicy.findFirst();
      const keys = Object.keys(texts);
      if (policy?.adoptedAt) return { added: 0, skipped: keys.length };
      const before = (policy?.content ?? {}) as Record<string, string>;
      const fresh = keys.filter((k) => !(before[k] ?? "").trim());
      if (fresh.length === 0) return { added: 0, skipped: keys.length };
      const content = { ...before, ...Object.fromEntries(fresh.map((k) => [k, texts[k]!])) };
      if (policy) await db.workPolicy.update({ where: { id: policy.id }, data: { content } });
      else await db.workPolicy.create({ data: { content } });
      return { added: fresh.length, skipped: keys.length - fresh.length };
    },
  },

  demo,
};
