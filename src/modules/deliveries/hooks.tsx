/** Det leveranserna hakar in i grunden: platserna, guiden, leverantörerna, kravlistorna, revisionsmappen, ändringsloggen och demon. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { prisma } from "@/core/db";
import { dayKey, formatStamp } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { ev, exportColumns, exportRange, type ModuleHooks } from "../hooks";
import { messages } from "./messages";
import { LIST_DAYS, outcomeLabel, problems, readingsLine, savedChecks, savedReadings } from "./rules";
import { demo } from "./setup";
import { counts, deliveriesBetween, listSince, takesDeliveries } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Frågorna med sina svar på en rad: "Var godset helt och oskadat? Ja". */
function checksLine(json: unknown, lang: Lang): string {
  const m = messages[lang];
  return savedChecks(json).map((c) => `${c.text} ${c.ok ? m.yes : m.no}`).join(" · ");
}

/** Meningen och fälten i ändringsloggen för modulens två tabeller. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const r = op === "DELETE" ? o : n;
  if (entry.tableName === "Delivery") {
    const name = s(r.supplierName);
    return {
      title: op === "INSERT" ? fmt(r.ok === false ? m.auditAddedBad : m.auditAdded, { name }) : op === "DELETE" ? fmt(m.auditRemoved, { name }) : fmt(m.auditChanged, { name }),
      labels: { supplierName: m.fieldSupplier, what: m.fieldWhat, readings: m.fieldReadings, checks: m.fieldChecks, outcome: m.fieldOutcome, ok: m.fieldOk, note: m.fieldNote, placeName: m.fieldPlace, doneByName: m.fieldBy, receivedAt: m.fieldWhen, issueLabel: m.fieldIssue },
      hidden: ["subjectKind", "subjectId", "placeId", "doneById", "source", "clientId", "issueKind", "issueId", ...(op === "UPDATE" ? [] : ["supplierName"])],
      show: (field, value) =>
        field === "readings" ? readingsLine(savedReadings(value), lang) || "–"
        : field === "checks" ? checksLine(value, lang) || "–"
        : field === "outcome" ? outcomeLabel(s(value), m)
        : field === "receivedAt" && typeof value === "string" ? formatStamp(new Date(value))
        : undefined,
    };
  }
  if (entry.tableName === "DeliveryPlace") {
    if (op === "UPDATE") return null;
    return { title: fmt(op === "INSERT" ? m.auditPlaceOn : m.auditPlaceOff, { place: s(r.placeName) }), labels: {}, hidden: ["placeId", "placeName"] };
  }
  return null;
}

export const hooks: ModuleHooks = {
  /** Guiden kan se att leveranserna kontrolleras: minst en de senaste trettio dagarna. */
  async facts() {
    return (await counts(listSince())).n > 0 ? ["deliveries.checked"] : [];
  },

  /** Platsens QR-kod visar "Ta emot en leverans" på de platser som är valda, eller på alla om ingen är vald. */
  async placeAvailable(place) {
    return withUnit(place.unitId, () => takesDeliveries(place.id));
  },

  /** Leveranserna från en leverantör i registret, de senaste först. "Öppen" betyder här med anmärkning. */
  async linked(kind, lang) {
    if (kind !== "suppliers") return null;
    const m = messages[lang];
    const rows = await prisma.delivery.findMany({ where: { subjectKind: kind, subjectId: { not: "" } }, orderBy: { receivedAt: "desc" }, take: 500 });
    return {
      title: m.linkedTitle, empty: m.linkedEmpty,
      add: { label: m.linkedAdd, href: (subjectId) => `/deliveries/new?from=${kind}:${subjectId}` },
      words: { line: m.linkedLine, hint: m.linkedHint, open: m.stBad, closed: m.stOk },
      rows: rows.map((d) => {
        const readings = savedReadings(d.readings);
        const wrong = d.ok ? "" : problems({ readings, checks: savedChecks(d.checks), outcome: d.outcome === "part" || d.outcome === "none" ? d.outcome : "all" }, m, lang).join(". ");
        return { subjectId: d.subjectId, id: d.id, title: formatStamp(d.receivedAt), detail: wrong || [d.what, readingsLine(readings, lang)].filter(Boolean).join(" · "), href: `/deliveries/${d.id}`, day: dayKey(d.receivedAt), open: !d.ok };
      }),
    };
  },

  audit,

  /** Underlaget till kravlistorna: att leveranserna kontrolleras när de kommer. */
  async evidence({ lang }) {
    const m = messages[lang];
    const n = await counts(listSince());
    const key = "deliveries.checked";
    if (n.n > 0) return [ev(key, "ok", fmt(m.evOk, { days: LIST_DAYS, n: n.n, bad: n.bad }), "/deliveries")];
    return [ev(key, "review", n.any ? fmt(m.evOld, { days: LIST_DAYS }) : m.evNone, "/deliveries")];
  },

  /** Revisionsmappen: alla leveranser under perioden, med vad som kontrollerades och vad anmärkningarna blev. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const list = await deliveriesBetween(exportRange(ctx));
    return [
      {
        name: m.exFile,
        columns: exportColumns(m.exCols, [18, 30, 30, 34, 60, 26, 18, 44, 20, 22, 12]),
        rows: list.map((d) => [
          formatStamp(d.receivedAt), d.supplierName, d.what || null, readingsLine(d.readings, ctx.lang) || null, d.checks.map((c) => `${c.text} ${c.ok ? m.yes : m.no}`).join("; ") || null,
          outcomeLabel(d.outcome, m), d.ok ? m.stOk : m.stBad, d.note || null, d.issue?.label ?? null, d.by || null, d.source === "qr" ? m.exViaQr : m.exViaApp,
        ]),
      },
    ];
  },

  demo,
};
