/** Det ändringshanteringen hakar in i grunden: översikten, menyn, ändringsloggen och demon. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { prisma } from "@/core/db";
import { fmt, type Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { PACKS } from "@/packs/registry";
import type { ModuleHooks } from "../hooks";
import { DEFAULT_CONTENT } from "./defaults";
import { messages } from "./messages";
import { assessmentOf, changeNo, stageLabel } from "./rules";
import { demo } from "./setup";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Frågans text, i vilket paket som helst (en nyckel betyder samma sak i alla). */
function questionLabel(key: string, lang: Lang): string {
  for (const c of [DEFAULT_CONTENT, ...PACKS.flatMap((p) => (p.content.changes ? [p.content.changes] : []))]) {
    const q = c.questions.find((x) => x.key === key);
    if (q) return q.label[lang];
  }
  return key;
}

/** Meningen och fälten i ändringsloggen. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  if (entry.tableName !== "Change") return null;
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const r = op === "DELETE" ? o : n;
  const words = { no: changeNo(Number(r.number)), title: s(r.title) };
  const title =
    op === "INSERT" ? fmt(m.auditProposed, words)
    : op === "DELETE" ? fmt(m.auditRemoved, words)
    : o.stage !== "doing" && n.stage === "doing" ? fmt(m.auditApproved, words)
    : o.stage !== "rejected" && n.stage === "rejected" ? fmt(m.auditRejected, words)
    : n.stage === "assessed" && (o.stage !== "assessed" || JSON.stringify(o.assessment) !== JSON.stringify(n.assessment) || o.riskNote !== n.riskNote) ? fmt(m.auditAssessed, words)
    : fmt(m.auditChanged, words);
  return {
    title,
    labels: {
      title: m.fieldTitle, what: m.fieldWhat, why: m.fieldWhy, plannedAt: m.fieldPlanned, stage: m.fieldStage, assessment: m.fieldAssessment, riskNote: m.riskNote,
      assessedByName: m.fieldAssessedBy, assessedAt: m.fieldAssessedAt, approvedByName: m.fieldApprovedBy, approvedAt: m.fieldApprovedAt, rejectedAt: m.fieldRejectedAt, rejectReason: m.rejectReason, proposedByName: m.fieldProposedBy,
    },
    hidden: ["number", "proposedById", "responsibleId", "approvedById", "updatedAt", ...(op === "UPDATE" ? [] : ["title"])],
    show: (field, value) => {
      if (field === "stage") return stageLabel(s(value), m);
      if (["plannedAt", "assessedAt", "approvedAt", "rejectedAt"].includes(field) && typeof value === "string") return value.slice(0, 10);
      if (field === "assessment") {
        const a = assessmentOf(value);
        return Object.entries(a).map(([key, v]) => `${questionLabel(key, lang)} ${v.answer === "yes" ? fmt(m.answerYes, { todo: v.todo }) : m.answerNo}`).join(" · ") || "–";
      }
      return undefined;
    },
  };
}

export const hooks: ModuleHooks = {
  /** Det som väntar på en ansvarig: förslag att bedöma, och bedömda ändringar som en annan ska godkänna. */
  async todo({ user, lang }) {
    if (user.role !== "ADMIN") return [];
    const m = messages[lang];
    const rows = await withUnit(user.unitId, () => prisma.change.findMany({ where: { stage: { in: ["proposed", "assessed"] } }, orderBy: { number: "asc" }, select: { id: true, number: true, title: true, stage: true, proposedById: true } }));
    const assess = rows.filter((r) => r.stage === "proposed");
    const approve = rows.filter((r) => r.stage === "assessed" && r.proposedById !== user.id);
    const out = [];
    if (approve.length === 1) out.push({ key: `change-approve-${approve[0]!.id}`, title: fmt(m.todoApproveOne, { no: changeNo(approve[0]!.number), title: approve[0]!.title }), text: m.todoApproveText, href: `/changes/${approve[0]!.id}`, urgent: false });
    if (approve.length > 1) out.push({ key: "changes-approve", title: fmt(m.todoApproveMany, { n: approve.length }), text: m.todoApproveText, href: "/changes", urgent: false });
    if (assess.length === 1) out.push({ key: `change-assess-${assess[0]!.id}`, title: fmt(m.todoAssessOne, { no: changeNo(assess[0]!.number), title: assess[0]!.title }), text: m.todoAssessText, href: `/changes/${assess[0]!.id}`, urgent: false });
    if (assess.length > 1) out.push({ key: "changes-assess", title: fmt(m.todoAssessMany, { n: assess.length }), text: m.todoAssessText, href: "/changes", urgent: false });
    return out;
  },

  /** Siffran i menyn: det som väntar på bedömning eller godkännande. */
  async badge({ user, lang }) {
    const n = await withUnit(user.unitId, () => prisma.change.count({ where: { stage: { in: ["proposed", "assessed"] } } }));
    return n ? { count: n, label: messages[lang].badge, hot: false } : null;
  },

  audit,
  demo,
};
