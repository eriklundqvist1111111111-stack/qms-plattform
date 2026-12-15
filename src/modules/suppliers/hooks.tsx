/** Det leverantörsregistret hakar in i grunden: översikten, menyn, Året, påminnelserna, guiden, avvikelserna, ändringsloggen och demon. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { fromIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { formatDay } from "@/core/format";
import { expiryChip } from "@/core/expiry";
import { fmt, MESSAGES, type Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { byName } from "@/core/sort";
import { PACKS } from "@/packs/registry";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { DEFAULT_CONTENT } from "./defaults";
import { messages } from "./messages";
import { verdictLabel } from "./rules";
import { demo } from "./setup";
import { dated, loadSuppliers } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Texten för en punkt i bedömningen, i vilket paket som helst (en nyckel betyder samma sak i alla). */
function pointLabel(key: string, lang: Lang): string {
  for (const c of [DEFAULT_CONTENT, ...PACKS.flatMap((p) => (p.content.suppliers ? [p.content.suppliers] : []))]) {
    const p = c.review.find((x) => x.key === key);
    if (p) return p.label[lang];
  }
  return key;
}

/** Meningen och fälten i ändringsloggen för modulens tre tabeller. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const r = op === "DELETE" ? o : n;
  const day = (v: unknown) => (typeof v === "string" ? v.slice(0, 10) : undefined);
  switch (entry.tableName) {
    case "Supplier": {
      const name = s(r.name);
      const title =
        op === "INSERT" ? fmt(m.auditAdded, { name })
        : op === "DELETE" ? fmt(m.auditRemoved, { name })
        : o.active === true && n.active === false ? fmt(m.auditOff, { name })
        : o.active === false && n.active === true ? fmt(m.auditOn, { name })
        : fmt(m.auditChanged, { name });
      return {
        title,
        labels: { name: m.fieldName, supplies: m.fieldSupplies, contact: m.fieldContact, phone: m.fieldPhone, email: m.fieldEmail, note: m.fieldNote, critical: m.fieldCritical, active: m.fieldActive },
        hidden: ["ownerId", ...(op === "UPDATE" ? [] : ["name"])],
      };
    }
    case "SupplierCert": {
      const who = { cert: s(r.name), name: s(r.supplierName) };
      return {
        title: fmt(op === "INSERT" ? m.auditCertAdded : op === "DELETE" ? m.auditCertRemoved : m.auditCertChanged, who),
        labels: { name: m.fieldCertName, expiresAt: m.fieldExpiresAt, location: m.fieldLocation },
        hidden: ["supplierId", "supplierName", ...(op === "UPDATE" ? [] : ["name"])],
        show: (field, value) => (field === "expiresAt" ? day(value) : undefined),
      };
    }
    case "SupplierReview":
      return {
        title: fmt(m.auditReview, { name: s(r.supplierName), verdict: verdictLabel(s(r.verdict), m).toLowerCase() }),
        labels: { reviewedAt: m.fieldReviewedAt, checks: m.fieldChecks, comment: m.fieldComment, doneByName: m.fieldDoneByName },
        hidden: ["supplierId", "supplierName", "doneById", "verdict"],
        show: (field, value) => (field === "reviewedAt" ? day(value) : field === "checks" && Array.isArray(value) ? value.map((k) => pointLabel(String(k), lang)).join("; ") || "–" : undefined),
      };
    default:
      return null;
  }
}

export const hooks: ModuleHooks = {
  /** Intyg som har gått ut och viktiga leverantörer som skulle ha bedömts. Högst en rad av varje. */
  async todo({ user, lang, now }) {
    const m = messages[lang];
    const late = (await withUnit(user.unitId, () => dated())).filter((d) => d.late);
    const day = (iso: string) => formatDay(fromIso(iso), now, lang);
    const out = [];
    const certs = late.filter((d) => d.kind === "cert");
    const reviews = late.filter((d) => d.kind === "review");
    if (certs.length === 1) out.push({ key: `suppliers-${certs[0]!.key}`, title: fmt(m.todoCertOne, { cert: certs[0]!.what, name: certs[0]!.supplier }), text: fmt(m.todoCertText, { day: day(certs[0]!.date) }), href: `/suppliers/${certs[0]!.supplierId}`, urgent: false });
    if (certs.length > 1) out.push({ key: "suppliers-certs", title: fmt(m.todoCertMany, { n: certs.length }), text: `${[...new Set(certs.map((c) => c.supplier))].slice(0, 3).join(", ")}${certs.length > 3 ? " …" : ""}`, href: "/suppliers", urgent: false });
    if (reviews.length === 1) out.push({ key: `suppliers-${reviews[0]!.key}`, title: fmt(m.todoReviewOne, { name: reviews[0]!.supplier }), text: fmt(m.todoReviewText, { day: day(reviews[0]!.date) }), href: `/suppliers/${reviews[0]!.supplierId}`, urgent: false });
    if (reviews.length > 1) out.push({ key: "suppliers-reviews", title: fmt(m.todoReviewMany, { n: reviews.length }), text: `${reviews.slice(0, 3).map((r) => r.supplier).join(", ")}${reviews.length > 3 ? " …" : ""}`, href: "/suppliers", urgent: false });
    return out;
  },

  async badge({ user, lang }) {
    const late = (await withUnit(user.unitId, () => dated())).filter((d) => d.late).length;
    return late ? { count: late, label: messages[lang].badgeLate, hot: true } : null;
  },

  /** Intyg som går ut och nästa bedömning, i Året, när båda modulerna är på. De trettio som kommer först. */
  async scheduled({ user, lang }) {
    const m = messages[lang];
    const list = await withUnit(user.unitId, () => dated());
    if (list.length === 0) return null;
    return {
      title: m.yearTitle,
      items: list.slice(0, 30).map((d) => ({
        key: d.key, name: d.kind === "cert" ? fmt(m.yearCert, { cert: d.what, name: d.supplier }) : fmt(m.yearReview, { name: d.supplier }),
        detail: d.kind === "cert" ? m.yearCertDetail : m.yearReviewDetail, owner: d.owner, nextAt: d.date, href: `/suppliers/${d.supplierId}`,
      })),
    };
  },

  /** Samma datum, till påminnelserna. De går till den som har kontakten med leverantören. */
  async due(lang) {
    const m = messages[lang];
    return (await dated()).map((d) => ({ key: `suppliers:${d.key}`, ownerId: d.ownerId, title: d.kind === "cert" ? fmt(m.yearCert, { cert: d.what, name: d.supplier }) : fmt(m.yearReview, { name: d.supplier }), due: d.date, source: m.title }));
  },

  /**
   * Guiden kan se att de viktiga leverantörerna bedöms: det finns minst en, och ingen är obedömd eller försenad.
   * (Varningstiden spelar ingen roll här: både Planerad och Snart räknas.) */
  async facts() {
    const critical = (await loadSuppliers(30)).active.filter((x) => x.critical);
    return critical.length > 0 && critical.every((x) => x.review.due === "planned" || x.review.due === "soon") ? ["suppliers.reviewed"] : [];
  },

  /** Leverantörerna som en avvikelse kan gälla. */
  async subjects(lang) {
    const m = messages[lang];
    return { label: m.subjectLabel, none: m.subjectNone, items: byName(await prisma.supplier.findMany({ where: { active: true }, select: { id: true, name: true } })) };
  },

  audit,

  /** Underlaget till kravlistorna: att de viktiga leverantörerna bedöms. */
  async evidence({ lang, warnDays }) {
    const m = messages[lang];
    const critical = (await loadSuppliers(warnDays)).active.filter((x) => x.critical);
    const bad = critical.filter((x) => x.review.due === "never" || x.review.due === "late").length;
    const key = "suppliers.reviewed";
    if (critical.length === 0) return [ev(key, "review", m.evNoCritical, "/suppliers")];
    return [bad ? ev(key, "missing", fmt(m.evNotReviewed, { n: bad, total: critical.length }), "/suppliers") : ev(key, "ok", fmt(m.evOk, { total: critical.length }), "/suppliers")];
  },

  /** Revisionsmappen: leverantörerna som används, deras intyg, och bedömningarna som gjordes under perioden. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const words = MESSAGES[ctx.lang].expiry;
    const range = exportRange(ctx);
    const active = (await loadSuppliers(ctx.warnDays)).active;
    const reviews = active.flatMap((s) => s.reviews.filter((r) => r.reviewedAt >= range.gte && r.reviewedAt < range.lt)).sort((a, b) => a.reviewedAt.getTime() - b.reviewedAt.getTime());
    return [
      {
        name: m.exFile,
        columns: exportColumns(m.exCols, [34, 34, 10, 15, 26, 17, 22]),
        rows: active.map((s) => [s.name, s.supplies || null, s.critical ? m.exYes : m.exNo, s.review.reviewedAt ? fromIso(s.review.reviewedAt) : null, s.review.verdict ? verdictLabel(s.review.verdict, m) : null, s.review.next ? fromIso(s.review.next) : null, s.owner?.name ?? null]),
      },
      {
        name: m.exFileCerts,
        columns: exportColumns(m.exColsCerts, [34, 34, 13, 16, 44]),
        rows: active.flatMap((s) => s.certs.map((c) => [s.name, c.name, c.expiresAt, expiryChip(c.status, words), c.location || null])),
      },
      { name: m.exFileReviews, columns: exportColumns(m.exColsReviews, [13, 34, 26, 70, 22]), rows: reviews.map((r) => [r.reviewedAt, r.supplierName, verdictLabel(r.verdict, m), r.comment || null, r.doneByName || null]) },
    ];
  },

  demo,
};
