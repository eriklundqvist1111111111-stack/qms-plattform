/** Det loggarna hakar in i grunden: översikten, menyn, guiden, platserna, kravlistorna, revisionsmappen, ändringsloggen och demon. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { prisma } from "@/core/db";
import { formatStamp } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import type { TodoItem } from "@/core/overview";
import { withUnit } from "@/core/scope";
import { ev, exportColumns, exportRange, type ModuleHooks } from "../hooks";
import { logsContent } from "./content-for";
import { messages } from "./messages";
import { everyLabel, formatValue, limitText, lowerFirst, stateLabel, valueText } from "./rules";
import { demo } from "./setup";
import { loadPoints, openOut, totals } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Meningen och fälten i ändringsloggen. Mätvärdena står bara där när ett tas bort eller ändras. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const r = op === "DELETE" ? o : n;
  if (entry.tableName === "LogPoint") {
    const name = s(r.name);
    const title =
      op === "INSERT" ? fmt(m.auditAdded, { name })
      : op === "DELETE" ? fmt(m.auditRemoved, { name })
      : o.active === true && n.active === false ? fmt(m.auditOff, { name })
      : o.active === false && n.active === true ? fmt(m.auditOn, { name })
      : fmt(m.auditChanged, { name });
    return {
      title,
      labels: { name: m.fieldName, kind: m.fieldKind, measure: m.fieldMeasure, min: m.fieldMin, max: m.fieldMax, every: m.fieldEvery, active: m.fieldActive },
      hidden: ["placeId", ...(op === "UPDATE" ? [] : ["name"])],
      show: (field, value) => (field === "every" && value ? everyLabel(s(value), m) : (field === "min" || field === "max") && typeof value === "number" ? formatValue(value, lang) : undefined),
    };
  }
  if (entry.tableName === "LogReading") {
    return {
      title: fmt(op === "DELETE" ? m.auditReadingRemoved : m.auditReadingChanged, { name: s(r.pointName) }),
      labels: { value: m.fieldValue, ok: m.fieldOk, handled: m.fieldHandled, note: m.fieldNote, doneByName: m.fieldBy, measuredAt: m.fieldWhen },
      hidden: ["pointId", "pointName", "doneById", "min", "max", "source", "measure", "clientId"],
      show: (field, value) => (field === "value" && typeof value === "number" ? valueText(value, s(r.measure), lang) : field === "measuredAt" && typeof value === "string" ? formatStamp(new Date(value)) : undefined),
    };
  }
  return null;
}

export const hooks: ModuleHooks = {
  /**
   * En mätpunkt utanför gränsen brådskar, så länge dess åtgärd är öppen. Raden har åtgärdens nyckel, så att
   * översikten inte visar åtgärden en gång till. Det som är dags att mäta syns, men går inte före.
   */
  async todo({ user, lang, now }) {
    const m = messages[lang];
    const { points, open } = await withUnit(user.unitId, async () => ({ points: await loadPoints(now, { active: true }), open: await openOut() }));
    const out: TodoItem[] = [];
    const outside = points.filter((p) => open.has(p.id));
    if (outside.length === 1) {
      const p = outside[0]!;
      const text = p.latest && !p.latest.ok ? fmt(m.todoOutText, { value: valueText(p.latest.value, p.measure, lang), limit: lowerFirst(limitText(p, p.measure, m, lang)) }) : open.get(p.id)!.title;
      out.push({ key: open.get(p.id)!.id, title: fmt(m.todoOutOne, { name: p.name }), text, href: `/logs/${p.id}`, urgent: true });
    }
    if (outside.length > 1) out.push({ key: "logs-out", title: fmt(m.todoOutMany, { n: outside.length }), text: `${outside.slice(0, 3).map((p) => p.name).join(", ")}${outside.length > 3 ? " …" : ""}`, href: "/logs", urgent: true });
    const due = points.filter((p) => p.state === "due" || p.state === "new");
    if (due.length === 1) out.push({ key: `logs-due-${due[0]!.id}`, title: fmt(m.todoDueOne, { name: due[0]!.name }), text: m.todoDueText, href: "/logs/log", urgent: false });
    if (due.length > 1) out.push({ key: "logs-due", title: fmt(m.todoDue, { n: due.length }), text: `${due.slice(0, 3).map((p) => p.name).join(", ")}${due.length > 3 ? " …" : ""}`, href: "/logs/log", urgent: false });
    return out;
  },

  /** Siffran i menyn: mätpunkter utanför gränsen. */
  async badge({ user, lang, now }) {
    const n = totals(await withUnit(user.unitId, () => loadPoints(now, { active: true }))).out;
    return n ? { count: n, label: messages[lang].badgeOut, hot: true } : null;
  },

  /** Guiden kan se att det finns något som loggas. */
  async facts() {
    return (await prisma.logPoint.count({ where: { active: true } })) > 0 ? ["logs.any"] : [];
  },

  /** Platsens QR-kod visar bara "Logga ett mätvärde" när det finns en mätpunkt där. */
  async placeAvailable(place) {
    return (await withUnit(place.unitId, () => prisma.logPoint.count({ where: { placeId: place.id, active: true } }))) > 0;
  },

  audit,

  /** Underlaget till kravlistorna: att det som ska mätas mäts i tid, och är inom gränserna. */
  async evidence({ lang }) {
    const m = messages[lang];
    const n = totals(await loadPoints(new Date(), { active: true }));
    const key = "logs.kept";
    if (n.points === 0) return [ev(key, "review", m.evNone, "/logs")];
    if (n.out) return [ev(key, "missing", fmt(m.evOut, n), "/logs")];
    return [n.due ? ev(key, "review", fmt(m.evDue, n), "/logs") : ev(key, "ok", fmt(m.evOk, n), "/logs")];
  },

  /** Revisionsmappen: mätpunkterna som de är i dag, och alla mätvärden under perioden. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const kinds = new Map(logsContent(ctx.pack).kinds.map((k) => [k.key, k.name[ctx.lang]]));
    const points = await loadPoints(new Date(), { active: true });
    const readings = await prisma.logReading.findMany({ where: { measuredAt: exportRange(ctx) }, orderBy: [{ measuredAt: "asc" }, { createdAt: "asc" }], include: { doneBy: { select: { name: true } } } });
    return [
      {
        name: m.exFile,
        columns: exportColumns(m.exCols, [34, 18, 18, 24, 22, 16, 18, 18]),
        rows: points.map((p) => [p.name, kinds.get(p.kind) ?? null, p.place?.name ?? null, limitText(p, p.measure, m, ctx.lang), everyLabel(p.every, m), p.latest ? valueText(p.latest.value, p.measure, ctx.lang) : null, p.latest ? formatStamp(p.latest.measuredAt) : null, stateLabel(p.state, m)]),
      },
      {
        name: m.exFileReadings,
        columns: exportColumns(m.exColsReadings, [18, 34, 10, 8, 24, 18, 30, 44, 22, 16]),
        rows: readings.map((r) => [formatStamp(r.measuredAt), r.pointName, r.value, r.measure || null, limitText(r, r.measure, m, ctx.lang), r.ok ? m.inside : m.outside, r.handled || null, r.note || null, r.doneBy?.name ?? (r.doneByName || null), r.source === "qr" ? m.exViaQr : m.exViaApp]),
      },
    ];
  },

  demo,
};
