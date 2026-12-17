/** Det ändringshanteringen hakar in i grunden: översikten, menyn, ändringsloggen och demon. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { prisma } from "@/core/db";
import { fmt, type Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { PACKS } from "@/packs/registry";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { DEFAULT_CONTENT } from "./defaults";
import { messages } from "./messages";
import { assessmentOf, changeNo, stageLabel, todosOf } from "./rules";
import { changesBetween, followUps, readyToFinish } from "./store";
import { toIso, todayIso } from "@/core/dates";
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
    : o.stage === "doing" && n.stage === "followup" ? fmt(m.auditDone, words)
    : o.stage === "followup" && n.stage === "closed" ? fmt(m.auditClosed, words)
    : o.stage === "followup" && n.stage === "proposed" ? fmt(m.auditBack, words)
    : o.stage !== "rejected" && n.stage === "rejected" ? fmt(m.auditRejected, words)
    : n.stage === "assessed" && (o.stage !== "assessed" || JSON.stringify(o.assessment) !== JSON.stringify(n.assessment) || o.riskNote !== n.riskNote) ? fmt(m.auditAssessed, words)
    : fmt(m.auditChanged, words);
  return {
    title,
    labels: {
      title: m.fieldTitle, what: m.fieldWhat, why: m.fieldWhy, plannedAt: m.fieldPlanned, stage: m.fieldStage, assessment: m.fieldAssessment, riskNote: m.riskNote,
      assessedByName: m.fieldAssessedBy, assessedAt: m.fieldAssessedAt, approvedByName: m.fieldApprovedBy, approvedAt: m.fieldApprovedAt, rejectedAt: m.fieldRejectedAt, rejectReason: m.rejectReason, proposedByName: m.fieldProposedBy,
      doneAt: m.fieldDoneAt, followUpAt: m.fieldFollowUpAt, followUpOk: m.fieldFollowUpOk, followUpNote: m.fieldFollowUpNote, closedAt: m.fieldClosedAt,
    },
    hidden: ["number", "proposedById", "responsibleId", "approvedById", "updatedAt", "doneByName", "closedByName", ...(op === "UPDATE" ? [] : ["title"])],
    show: (field, value) => {
      if (field === "stage") return stageLabel(s(value), m);
      if (["plannedAt", "assessedAt", "approvedAt", "rejectedAt", "doneAt", "followUpAt", "closedAt"].includes(field) && typeof value === "string") return value.slice(0, 10);
      if (field === "followUpOk" && typeof value === "boolean") return value ? m.yes : m.no;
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
    const m = messages[lang];
    // Den som håller i en ändring, eller en ansvarig: markera som genomförd när allt är klart, och följ upp på dagen.
    const today = todayIso();
    const { ready, follow } = await withUnit(user.unitId, async () => ({ ready: await readyToFinish(), follow: (await followUps()).filter((f) => toIso(f.followUpAt!) <= today) }));
    const own = <T extends { responsibleId: string | null }>(list: T[]) => list.filter((c) => user.role === "ADMIN" || c.responsibleId === user.id);
    const drive = [];
    const due = own(follow);
    if (due.length === 1) drive.push({ key: `change-follow-${due[0]!.id}`, title: fmt(m.todoFollowOne, { no: changeNo(due[0]!.number), title: due[0]!.title }), text: m.todoFollowText, href: `/changes/${due[0]!.id}`, urgent: false });
    if (due.length > 1) drive.push({ key: "changes-follow", title: fmt(m.todoFollowMany, { n: due.length }), text: m.todoFollowText, href: "/changes", urgent: false });
    const first = own(ready)[0];
    if (first) drive.push({ key: `change-finish-${first.id}`, title: fmt(m.todoFinishOne, { no: changeNo(first.number), title: first.title }), text: m.todoFinishText, href: `/changes/${first.id}`, urgent: false });
    if (user.role !== "ADMIN") return drive;
    const rows = await withUnit(user.unitId, () => prisma.change.findMany({ where: { stage: { in: ["proposed", "assessed"] } }, orderBy: { number: "asc" }, select: { id: true, number: true, title: true, stage: true, proposedById: true } }));
    const assess = rows.filter((r) => r.stage === "proposed");
    const approve = rows.filter((r) => r.stage === "assessed" && r.proposedById !== user.id);
    const out = [...drive];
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

  /** Uppföljningarna i Året, när båda modulerna är på. */
  async scheduled({ user, lang }) {
    const m = messages[lang];
    const list = await withUnit(user.unitId, () => followUps());
    if (list.length === 0) return null;
    return { title: m.yearTitle, items: list.slice(0, 30).map((c) => ({ key: `change-${c.id}`, name: fmt(m.yearItem, { no: changeNo(c.number), title: c.title }), detail: m.yearDetail, owner: c.responsible?.name ?? null, nextAt: toIso(c.followUpAt!), href: `/changes/${c.id}` })) };
  },

  /** Samma datum, till påminnelserna. De går till den som håller i ändringen. Bara numret och rubriken. */
  async due(lang) {
    const m = messages[lang];
    return (await followUps()).map((c) => ({ key: `changes:${c.id}`, ownerId: c.responsibleId, title: fmt(m.yearItem, { no: changeNo(c.number), title: c.title }), due: toIso(c.followUpAt!), source: m.eyebrow }));
  },

  audit,

  /**
   * Underlaget till kravlistorna: att ändringar planeras och följs upp. En uppföljning som skulle ha gjorts,
   * eller ett förslag som har väntat mer än trettio dagar: se över.
   */
  async evidence({ lang }) {
    const m = messages[lang];
    const key = "changes.handled";
    const today = todayIso();
    const rows = await prisma.change.findMany({ select: { stage: true, followUpAt: true, createdAt: true } });
    if (rows.length === 0) return [ev(key, "review", m.evNone, "/changes")];
    const late = rows.filter((r) => r.stage === "followup" && r.followUpAt && toIso(r.followUpAt) < today).length;
    if (late) return [ev(key, "review", fmt(m.evLate, { n: late }), "/changes")];
    const limit = Date.now() - 30 * 86_400_000;
    const waiting = rows.filter((r) => (r.stage === "proposed" || r.stage === "assessed") && r.createdAt.getTime() < limit).length;
    return [waiting ? ev(key, "review", fmt(m.evWaiting, { n: waiting }), "/changes") : ev(key, "ok", fmt(m.evOk, { n: rows.length }), "/changes")];
  },

  /** Revisionsmappen: ändringarna som kom in under perioden, och de som fortfarande pågår. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const rows = await changesBetween(exportRange(ctx));
    return [{
      name: m.exFile,
      columns: exportColumns(m.exCols, [8, 40, 26, 13, 22, 13, 22, 22, 60, 13, 22, 13, 60, 13]),
      rows: rows.map((c) => [
        changeNo(c.number), c.title, stageLabel(c.stage, m), exportDay(c.createdAt), c.proposedByName || null, exportDay(c.plannedAt), c.responsible?.name ?? null, c.assessedByName || null,
        todosOf(assessmentOf(c.assessment)).map((t) => t.todo).join("; ") || null, exportDay(c.approvedAt), c.approvedByName || null, exportDay(c.doneAt),
        c.followUpOk === null ? null : `${c.followUpOk ? m.yes : m.no}: ${c.followUpNote}`, exportDay(c.closedAt),
      ]),
    }];
  },

  demo,
};
