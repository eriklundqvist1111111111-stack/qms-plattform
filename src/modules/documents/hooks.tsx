/** Det dokumentmodulen hakar in i grunden: översikten, menyn, ändringsloggen, demon och starten. */
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { fromIso, toIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { fileSizeText } from "@/core/file-rules";
import { formatDay } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { fieldTitle, TEMPLATE_FIELDS, type ImportRow } from "./import";
import { acksBetween, toAcknowledge } from "./acks";
import { saveImport } from "./import-store";
import { purgeDocuments, restoreDocument, trashedDocuments } from "./trash";
import { messages } from "./messages";
import { CURRENT, keepLabel, monthsLabel, stageLabel } from "./rules";
import { isExtended } from "@/core/levels";
import { demo, onEnable } from "./setup";
import { startDue } from "./start-due";
import { counts, registerRows, warnDaysFor } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Meningen och fälten i ändringsloggen för modulens fyra tabeller. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const r = op === "DELETE" ? o : n;
  const ctx = obj(entry.context);
  const labels = {
    mustRead: m.fieldMustRead,
    code: m.code, title: m.docTitle, area: m.area, type: m.type, owner: m.owner, location: m.location, name: m.name,
    version: m.version, signedAt: m.signedAt, validMonths: m.validFor, reviewAt: m.colReview, obsoleteAt: m.fieldObsoleteAt,
    external: m.external, issuer: m.issuer, withdrawnAt: m.fieldWithdrawnAt, withdrawReason: m.withdrawReason, withdrawnByName: m.fieldWithdrawnBy, keepYears: m.keepTitle,
    stage: m.fieldStage, reason: m.reason, changes: m.changes, returnNote: m.fieldReturnNote, submittedAt: m.fieldSubmittedAt,
  };
  const day = (field: string, v: unknown) => (["signedAt", "reviewAt", "obsoleteAt", "submittedAt"].includes(field) && typeof v === "string" ? v.slice(0, 10) : undefined);
  switch (entry.tableName) {
    case "DocumentArea":
    case "DocumentType": {
      const area = entry.tableName === "DocumentArea";
      const title =
        op === "INSERT" ? fmt(area ? m.auditAreaAdded : m.auditTypeAdded, { name: s(r.name) })
        : op === "DELETE" ? fmt(area ? m.auditAreaRemoved : m.auditTypeRemoved, { name: s(r.name) })
        : fmt(area ? m.auditAreaRenamed : m.auditTypeRenamed, { from: s(o.name), to: s(n.name) });
      return { title, labels, hidden: ["name"] };
    }
    case "DocumentSettings":
      return { title: m.auditKeep, labels, show: (field, value) => (field === "keepYears" && typeof value === "number" ? keepLabel(value, m) : undefined) };
    case "Document": {
      // Nivån Utökad: dokumentet dras in, eller tas tillbaka.
      if (op === "UPDATE" && !o.withdrawnAt && n.withdrawnAt) return { title: fmt(m.auditWithdrawnDoc, { code: s(n.code) }), labels, hidden: ["updatedAt", "withdrawnByName"], show: (field, value) => (field === "withdrawnAt" && typeof value === "string" ? value.slice(0, 10) : undefined) };
      if (op === "UPDATE" && o.withdrawnAt && !n.withdrawnAt) return { title: fmt(m.auditRestoredDoc, { code: s(n.code) }), labels, hidden: ["updatedAt", "withdrawnAt", "withdrawReason", "withdrawnByName"] };
      // Papperskorgen: borttaget, återställt eller rensat för gott.
      const bin = ["updatedAt", "deletedAt", "deletedByName"];
      if (op === "UPDATE" && !o.deletedAt && n.deletedAt) return { title: fmt(m.auditDocRemoved, { code: s(n.code), title: s(n.title) }), labels, hidden: bin };
      if (op === "UPDATE" && o.deletedAt && !n.deletedAt) return { title: fmt(m.auditDocRestored, { code: s(n.code) }), labels, hidden: bin };
      if (op === "DELETE" && o.deletedAt) return { title: fmt(m.auditDocPurged, { code: s(o.code) }), labels, hidden: Object.keys(o) };
      const title = op === "INSERT" ? fmt(m.auditDocAdded, { code: s(r.code), title: s(r.title) }) : op === "DELETE" ? fmt(m.auditDocRemoved, { code: s(r.code), title: s(r.title) }) : fmt(m.auditDocChanged, { code: s(n.code) });
      // Område, typ och ägare visas med namn i stället för id.
      return {
        title, labels,
        hidden: ["areaId", "typeId", "ownerId", "updatedAt", ...(op === "UPDATE" ? [] : ["code", "title"])],
        before: op === "UPDATE" ? { area: ctx.oldArea, type: ctx.oldType, owner: ctx.oldOwner } : { area: ctx.area, type: ctx.type, owner: ctx.owner },
        after: { area: ctx.area, type: ctx.type, owner: ctx.owner },
      };
    }
    case "DocumentAck": {
      const who = { name: s(r.name), label: s(r.label) };
      return {
        title: fmt(op === "DELETE" ? m.auditAckRemoved : r.how === "paper" ? m.auditAckPaper : m.auditAck, who),
        labels: {},
        hidden: ["versionId", "label", "userId", "name", "how", "addedByName"],
      };
    }
    case "DocumentFile":
      // Var filen ligger i lagringen visas aldrig, bara vad den heter och hur stor den är.
      return {
        title: fmt(op === "DELETE" ? m.auditFileRemoved : m.auditFileAdded, { name: s(r.name), label: s(r.label) }),
        labels: { size: m.fieldFileSize },
        hidden: ["versionId", "label", "name", "type", "pathname", "uploadedById", "uploadedByName"],
        show: (field, value) => (field === "size" && typeof value === "number" ? fileSizeText(value, lang) : undefined),
      };
    case "DocumentReader":
      // Nivån Utökad: vem som ska läsa dokumentet.
      return { title: fmt(op === "DELETE" ? m.auditReaderRemoved : m.auditReaderAdded, { name: s(r.name), label: s(r.label) }), labels: {}, hidden: ["documentId", "userId", "label", "name"] };
    case "DocumentSignature":
      // Underskriften i fyra ögon: vem som skrev under, och som vad.
      if (op !== "INSERT") return { title: fmt(m.auditSignatureRemoved, { name: s(r.name), label: s(r.label) }), labels: {}, hidden: ["versionId", "label", "role", "userId", "name", "signedAt"] };
      return { title: fmt(r.role === "approver" ? m.auditSignedApprover : m.auditSignedAuthor, { name: s(r.name), label: s(r.label) }), labels: {}, hidden: ["versionId", "label", "role", "userId", "name", "signedAt"] };
    case "DocumentVersion": {
      const code = s(ctx.documentCode) || m.auditDeletedDoc;
      const v = s(r.version);
      // Nivån Utökad: stegen i fyra ögon har egna meningar.
      // En godkänd version som gäller från ett senare datum, och dagen den börjar gälla.
      if (op === "UPDATE" && o.stage === "review" && n.stage === "scheduled") return { title: fmt(m.auditApprovedLater, { v, code, date: s(n.signedAt).slice(0, 10) }), labels, hidden: ["documentId", "createdById", "stage"], show: (field, value) => (field === "validMonths" && typeof value === "number" ? monthsLabel(value, m) : day(field, value)) };
      if (op === "UPDATE" && o.stage === "scheduled" && n.stage === "approved") return { title: fmt(m.auditActivated, { v, code }), labels, hidden: ["documentId", "createdById", "stage"] };
      const step =
        op === "INSERT" && r.stage === "draft" ? m.auditDraft
        : op === "DELETE" && r.stage !== "approved" && r.stage !== undefined ? m.auditWithdrawn
        : op === "UPDATE" && o.stage === "draft" && n.stage === "review" ? m.auditSubmitted
        : op === "UPDATE" && o.stage === "review" && n.stage === "approved" ? m.auditApproved
        : op === "UPDATE" && o.stage === "review" && n.stage === "draft" ? m.auditReturned
        : null;
      if (step) {
        return {
          title: fmt(step, { v, code }), labels,
          hidden: ["documentId", "createdById", ...(op === "UPDATE" ? [] : ["version", "stage"])],
          show: (field, value) => (field === "validMonths" && typeof value === "number" ? monthsLabel(value, m) : field === "stage" ? stageLabel(s(value), m) || undefined : day(field, value)),
        };
      }
      const onlyObsolete = op === "UPDATE" && !o.obsoleteAt && !!n.obsoleteAt && o.version === n.version && o.signedAt === n.signedAt && o.validMonths === n.validMonths;
      const title =
        op === "INSERT" ? fmt(m.auditVersionAdded, { v, code })
        : op === "DELETE" ? fmt(m.auditVersionRemoved, { v, code })
        : fmt(onlyObsolete ? m.auditVersionObsolete : m.auditVersionCorrected, { v, code });
      return {
        title, labels,
        hidden: ["documentId", "createdById", ...(op === "UPDATE" ? [] : ["version"])],
        show: (field, value) => (field === "validMonths" && typeof value === "number" ? monthsLabel(value, m) : field === "stage" ? stageLabel(s(value), m) || undefined : day(field, value)),
      };
    }
    default:
      return null;
  }
}

export const hooks: ModuleHooks = {
  onEnable,

  /** Försenade granskningar hör hemma överst på översikten. */
  async todo({ user, lang }) {
    const m = messages[lang];
    const rows = await withUnit(user.unitId, async () => registerRows(await warnDaysFor(user.unitId), m, { status: "late" }));
    // Det personen själv ska läsa och kvittera. Inte en läsare: hen arbetar inte här.
    const mine = await withUnit(user.unitId, () => toAcknowledge(user.id));
    const read = mine.length === 1 ? [{ key: `doc-ack-${mine[0]!.id}`, title: fmt(m.todoAckOne, { code: mine[0]!.code, title: mine[0]!.title }), text: mine[0]!.before ? fmt(m.todoAckBefore, { date: mine[0]!.before }) : m.todoAckOneText, href: `/documents/${mine[0]!.id}`, urgent: false }]
      : mine.length > 1 ? [{ key: "docs-ack", title: fmt(m.todoAckMany, { n: mine.length }), text: `${mine.slice(0, 3).map((d) => d.code).join(", ")}${mine.length > 3 ? " …" : ""}`, href: `/documents/${mine[0]!.id}`, urgent: false }]
      : [];
    // Nivån Utökad: versioner som väntar på personens godkännande, och utkast som skickades tillbaka till hen.
    if (isExtended(user, "documents")) {
      const { wait, back } = await withUnit(user.unitId, async () => ({
        wait: user.role === "ADMIN" ? await prisma.documentVersion.findMany({ where: { stage: "review", NOT: { createdById: user.id } }, select: { version: true, document: { select: { id: true, code: true } } }, orderBy: { submittedAt: "asc" } }) : [],
        back: await prisma.documentVersion.findMany({ where: { stage: "draft", createdById: user.id, returnNote: { not: "" } }, select: { version: true, document: { select: { id: true, code: true } } }, take: 1 }),
      }));
      if (wait.length === 1) read.push({ key: `doc-approve-${wait[0]!.document.id}`, title: fmt(m.todoApproveOne, { code: wait[0]!.document.code, v: wait[0]!.version }), text: m.todoApproveText, href: `/documents/${wait[0]!.document.id}`, urgent: false });
      else if (wait.length > 1) read.push({ key: "docs-approve", title: fmt(m.todoApproveMany, { n: wait.length }), text: `${wait.slice(0, 3).map((w) => w.document.code).join(", ")}${wait.length > 3 ? " …" : ""}`, href: "/documents", urgent: false });
      for (const b of back) read.push({ key: `doc-returned-${b.document.id}`, title: fmt(m.todoReturnedOne, { code: b.document.code, v: b.version }), text: m.todoReturnedText, href: `/documents/${b.document.id}`, urgent: false });
    }
    const first = rows[0];
    if (!first) return read;
    if (rows.length === 1) {
      return [...read, { key: `doc-${first.id}`, title: fmt(m.todoOne, { code: first.code, title: first.title }), text: fmt(m.lateDays, { n: -first.status.days }), href: `/documents/${first.id}`, urgent: true }];
    }
    return [...read, { key: "docs-late", title: fmt(m.todoMany, { n: rows.length }), text: `${rows.slice(0, 3).map((r) => r.code).join(", ")}${rows.length > 3 ? " …" : ""}`, href: "/documents?status=late", urgent: true }];
  },

  async badge({ user, lang }) {
    const m = messages[lang];
    const late = await withUnit(user.unitId, async () => counts(await registerRows(await warnDaysFor(user.unitId), m)).late);
    return late ? { count: late, label: m.badgeLate, hot: true } : null;
  },

  /** Kommande granskningar: det försenade och det närmaste, högst fem rader. */
  async section({ user, lang, now }) {
    const m = messages[lang];
    const rows = (await withUnit(user.unitId, async () => registerRows(await warnDaysFor(user.unitId), m))).slice(0, 5);
    return (
      <section aria-labelledby="docs-upcoming" className="card flex min-w-0 flex-col gap-4 p-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="docs-upcoming" className="h2">{m.sectionTitle}</h2>
          <Link href="/documents" className="text-sm font-semibold text-brand-text underline hover:text-brand-deep">{m.showAll}</Link>
        </div>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">{m.sectionEmpty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse md:min-w-[560px] text-sm leading-5">
              <thead>
                <tr className="bg-fade-soft text-left text-brand-deep">
                  <th className="rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.colDocument}</th>
                  <th className="hidden px-2 py-2.5 font-semibold md:px-3 md:table-cell">{m.colOwner}</th>
                  <th className="px-2 py-2.5 font-semibold md:px-3">{m.colReview}</th>
                  <th className="rounded-r-xl px-2 py-2.5 font-semibold md:px-3">{m.colStatus}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-line first:border-t-0">
                    <td className="px-2 py-3.5 md:px-3">
                      <Link href={`/documents/${r.id}`} className="block font-semibold hover:underline">{r.title}</Link>
                      <small className="text-xs text-muted">{fmt(m.versionOf, { code: r.code, v: r.version })}</small>
                      <small className="block text-xs text-muted md:hidden">{r.owner ?? m.noOwner}</small>
                    </td>
                    <td className="hidden px-2 py-3.5 md:px-3 md:table-cell">{r.owner ?? m.noOwner}</td>
                    <td className="px-2 py-3.5 md:px-3 whitespace-nowrap">{formatDay(fromIso(r.reviewAt), now, lang)}</td>
                    <td className="px-2 py-3.5 md:px-3"><Chip tone={r.status.tone}>{r.status.label}</Chip></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  },

  /** Granskningar till påminnelserna: den gällande versionen av varje dokument, till dokumentets ägare. */
  async due(lang) {
    const m = messages[lang];
    // Morgonens körning: godkända versioner vars dag har kommit börjar gälla (nivån Utökad).
    await startDue();
    const versions = await prisma.documentVersion.findMany({ where: { ...CURRENT, document: { withdrawnAt: null } }, select: { reviewAt: true, document: { select: { id: true, code: true, title: true, ownerId: true } } } });
    return versions.map((v) => ({ key: `document:${v.document.id}`, ownerId: v.document.ownerId, title: fmt(m.dueTitle, { code: v.document.code, title: v.document.title }), due: toIso(v.reviewAt), source: m.title }));
  },

  audit,

  /** Guiden kan se om det finns något inlagt. */
  async facts() {
    return (await prisma.document.count()) > 0 ? ["documents.any"] : [];
  },

  /** Underlaget till kravlistorna: att rutiner och instruktioner finns skrivna, och hålls aktuella. */
  async evidence({ lang, warnDays }) {
    const m = messages[lang];
    const c = counts(await registerRows(warnDays, m));
    if (c.all === 0) return [ev("documents.register", "missing", m.evNone, "/documents")];
    return [c.late ? ev("documents.register", "review", fmt(m.evLate, { n: c.all, late: c.late }), "/documents?status=late") : ev("documents.register", "ok", fmt(m.evOk, { n: c.all }), "/documents")];
  },

  /** Revisionsmappen: registret som det är nu, med samma kolumner som Excel-filen från registret. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const rows = await registerRows(ctx.warnDays, m);
    const widths: Record<string, number> = { code: 14, title: 44, area: 18, type: 16, version: 10, signedAt: 13, validMonths: 20, owner: 22, location: 36 };
    const acks = await acksBetween(exportRange(ctx));
    return [...(acks.length ? [{ name: m.exFileAcks, columns: exportColumns(m.exColsAcks, [14, 18, 44, 28, 20]), rows: acks.map((a) => [exportDay(a.createdAt), a.label, a.version.document.title, a.name, a.how === "paper" ? m.ackHowPaper : m.ackHowApp]) }] : []), {
      name: m.exFile,
      // De fyra sista kolumnerna hör till nivån Utökad, och är tomma annars.
      columns: [...TEMPLATE_FIELDS.map((f) => ({ title: fieldTitle(f, m), width: widths[f] })), { title: m.colReview, width: 16 }, { title: m.colStatus, width: 16 }, ...exportColumns(m.exColsExtra, [40, 40, 24, 24, 28])],
      rows: [...rows].sort((a, b) => a.code.localeCompare(b.code)).map((r) => [r.code, r.title, r.area, r.type, r.version, fromIso(r.signedAt), r.validMonths, r.owner, r.location, fromIso(r.reviewAt), r.status.label, r.reason || null, r.changes || null, r.author || null, r.approver || null, r.external ? r.issuer || m.external : null]),
    }];
  },

  /**
   * Gemensamma underlag: registrets dokument med sin gällande version. På den andra enheten läggs de som
   * saknas (efter ID-nummer) in, med områden och typer som behövs. Ägaren väljs där.
   */
  share: {
    async read(lang) {
      const docs = await prisma.document.findMany({
        where: { withdrawnAt: null },
        orderBy: { code: "asc" },
        select: { code: true, title: true, location: true, area: { select: { name: true } }, type: { select: { name: true } }, versions: { where: CURRENT, orderBy: { signedAt: "desc" }, take: 1, select: { version: true, signedAt: true, validMonths: true } } },
      });
      const rows: ImportRow[] = docs.flatMap((d, i) => {
        const v = d.versions[0];
        return v ? [{ line: i + 2, code: d.code, title: d.title, area: d.area.name, type: d.type.name, version: v.version, signedAt: toIso(v.signedAt), validMonths: v.validMonths, owner: "", location: d.location }] : [];
      });
      return rows.length ? { label: messages[lang].shareLabel, detail: fmt(messages[lang].shareDetail, { n: rows.length }), data: rows } : null;
    },
    async write(db, data, by) {
      const res = await saveImport(db, data as ImportRow[], by.id);
      return { added: res.imported, skipped: res.skipped };
    },
  },

  /** Papperskorgen: dokumenten som är borttagna, med versioner och filer. */
  trash: { list: () => trashedDocuments(), restore: restoreDocument, purge: purgeDocuments },

  demo,
};
