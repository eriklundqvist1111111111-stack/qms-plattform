/** Det utrustningsregistret hakar in i grunden: översikten, menyn, Året, påminnelserna, guiden, platserna, avvikelserna, ändringsloggen och demon. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { prisma } from "@/core/db";
import { fmt, type Lang } from "@/core/i18n";
import type { TodoItem } from "@/core/overview";
import { withUnit } from "@/core/scope";
import { byName } from "@/core/sort";
import { warnDaysFor } from "@/core/unit-store";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { messages } from "./messages";
import { everyOf, everyText, label } from "./rules";
import { demo } from "./setup";
import { statusWord } from "./status";
import { loadEquipment, statuses } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Meningen och fälten i ändringsloggen för modulens tre tabeller. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const r = op === "DELETE" ? o : n;
  const day = (v: unknown) => (typeof v === "string" ? v.slice(0, 10) : undefined);
  switch (entry.tableName) {
    case "Equipment": {
      const name = label({ name: s(r.name), tag: s(r.tag) });
      const title =
        op === "INSERT" ? fmt(m.auditAdded, { name })
        : op === "DELETE" ? fmt(m.auditRemoved, { name })
        : o.active === true && n.active === false ? fmt(m.auditOff, { name })
        : o.active === false && n.active === true ? fmt(m.auditOn, { name })
        : fmt(m.auditChanged, { name });
      return { title, labels: { name: m.fieldName, tag: m.fieldTag, note: m.fieldNote, active: m.fieldActive, maker: m.fieldMaker, model: m.fieldModel, serial: m.fieldSerial }, hidden: ["ownerId", "placeId", ...(op === "UPDATE" ? [] : ["name", "tag"])] };
    }
    case "EquipmentCheck": {
      const who = { check: s(r.name), name: s(r.equipmentName) };
      const title =
        op === "INSERT" ? fmt(m.auditCheckAdded, who)
        : op === "DELETE" ? fmt(m.auditCheckRemoved, who)
        : o.active === true && n.active === false ? fmt(m.auditCheckOff, who)
        : o.active === false && n.active === true ? fmt(m.auditCheckOn, who)
        : fmt(m.auditCheckChanged, who);
      const unit = (v: unknown) => ({ day: m.unitDay, week: m.unitWeek, month: m.unitMonth })[everyOf(s(v))];
      return { title, labels: { name: m.fieldCheckName, months: m.fieldMonths, every: m.fieldEvery, blocks: m.fieldBlocks, active: m.fieldCheckActive }, hidden: ["equipmentId", "equipmentName", ...(op === "UPDATE" ? [] : ["name"])], show: (field, value) => (field === "every" ? unit(value) : undefined) };
    }
    case "EquipmentRecord": {
      const who = { check: s(r.checkName), name: s(r.equipmentName) };
      return {
        title: fmt(op === "DELETE" ? m.auditRecordRemoved : r.result === "failed" ? m.auditRecordFailed : m.auditRecordOk, who),
        labels: { doneAt: m.fieldDoneAt, nextAt: m.fieldNextAt, note: m.fieldNote, location: m.fieldLocation, doneByName: m.fieldDoneByName },
        hidden: ["checkId", "equipmentName", "checkName", "doneById", "result"],
        show: (field, value) => (field === "doneAt" || field === "nextAt" ? day(value) : undefined),
      };
    }
    case "EquipmentFile":
      // Var filen ligger i lagringen står aldrig i loggen som visas.
      return {
        title: fmt(op === "DELETE" ? m.auditFileRemoved : m.auditFileAdded, { file: s(r.name), label: s(r.label) }),
        labels: { name: m.fieldFileName, size: m.fieldFileSize },
        hidden: ["recordId", "label", "name", "type", "pathname", "uploadedById", "uploadedByName"],
      };
    default:
      return null;
  }
}

const load = (unitId: string) => withUnit(unitId, async () => statuses(await warnDaysFor(unitId)));

export const hooks: ModuleHooks = {
  /**
   * Spärrad utrustning brådskar: den får inte användas. Annat som inte är i ordning syns, men går inte före.
   * Högst en rad av varje.
   */
  async todo({ user, lang }) {
    const m = messages[lang];
    const late = (await load(user.unitId)).filter((x) => x.late);
    const out: TodoItem[] = [];
    const blocking = late.filter((x) => x.blocks);
    const blocked = [...new Map(blocking.map((x) => [x.equipmentId, x])).values()];
    if (blocked.length === 1) out.push({ key: `equipment-blocked-${blocked[0]!.equipmentId}`, title: fmt(m.todoBlockedOne, { name: blocked[0]!.equipment }), text: fmt(m.todoBlockedText, { check: blocking.filter((x) => x.equipmentId === blocked[0]!.equipmentId).map((x) => x.check).join(", ") }), href: `/equipment/${blocked[0]!.equipmentId}`, urgent: true });
    if (blocked.length > 1) out.push({ key: "equipment-blocked", title: fmt(m.todoBlockedMany, { n: blocked.length }), text: `${blocked.slice(0, 3).map((x) => x.equipment).join(", ")}${blocked.length > 3 ? " …" : ""}`, href: "/equipment", urgent: true });
    const other = late.filter((x) => !x.blocks);
    if (other.length === 1) out.push({ key: `equipment-late-${other[0]!.key}`, title: fmt(m.todoLateOne, { check: other[0]!.check, name: other[0]!.equipment }), text: other[0]!.kind === "failed" ? m.stFailed : m.stExpired, href: `/equipment/${other[0]!.equipmentId}`, urgent: false });
    if (other.length > 1) out.push({ key: "equipment-late", title: fmt(m.todoLateMany, { n: other.length }), text: `${[...new Set(other.map((x) => x.equipment))].slice(0, 3).join(", ")}${other.length > 3 ? " …" : ""}`, href: "/equipment", urgent: false });
    return out;
  },

  async badge({ user, lang }) {
    const late = (await load(user.unitId)).filter((x) => x.late).length;
    return late ? { count: late, label: messages[lang].badgeLate, hot: true } : null;
  },

  /** Nästa kalibrering, service och besiktning, i Året, när båda modulerna är på. De trettio som kommer först. */
  async scheduled({ user, lang }) {
    const m = messages[lang];
    const list = (await load(user.unitId)).filter((x) => x.next);
    if (list.length === 0) return null;
    return { title: m.yearTitle, items: list.slice(0, 30).map((x) => ({ key: x.key, name: fmt(m.yearItem, { check: x.check, name: x.equipment }), detail: x.blocks ? m.blocksChip : "", owner: x.owner, nextAt: x.next!, href: `/equipment/${x.equipmentId}` })) };
  },

  /** Samma datum, till påminnelserna. De går till den som ansvarar för utrustningen. */
  async due(lang) {
    const m = messages[lang];
    return (await statuses(30)).filter((x) => x.next).map((x) => ({ key: `equipment:${x.key}`, ownerId: x.ownerId, title: fmt(m.yearItem, { check: x.check, name: x.equipment }), due: x.next!, source: m.title }));
  },

  /**
   * Guiden kan se att utrustningen hålls efter: det finns något som görs regelbundet, och allt är i ordning.
   * (Varningstiden spelar ingen roll här: både I ordning och Snart dags räknas.)
   */
  async facts() {
    const list = await statuses(30);
    return list.length > 0 && list.every((x) => x.kind === "valid" || x.kind === "soon") ? ["equipment.checked"] : [];
  },

  /** Platsens QR-kod visar bara "Se om utrustningen får användas" när det står utrustning där. */
  async placeAvailable(place) {
    return (await withUnit(place.unitId, () => prisma.equipment.count({ where: { placeId: place.id, active: true } }))) > 0;
  },

  /** Utrustningen som en avvikelse kan gälla. */
  async subjects(lang) {
    const m = messages[lang];
    const rows = await prisma.equipment.findMany({ where: { active: true }, select: { id: true, name: true, tag: true } });
    return { label: m.subjectLabel, none: m.subjectNone, items: byName(rows.map((e) => ({ id: e.id, name: label(e) }))) };
  },

  audit,

  /** Underlaget till kravlistorna: att mätverktyg och maskiner kalibreras, servas och besiktas. */
  async evidence({ lang, warnDays }) {
    const m = messages[lang];
    const list = await statuses(warnDays);
    const key = "equipment.checked";
    if (list.length === 0) return [ev(key, "review", m.evNone, "/equipment")];
    const blocked = new Set(list.filter((x) => x.late && x.blocks).map((x) => x.equipmentId)).size;
    const late = list.filter((x) => x.late).length;
    if (blocked) return [ev(key, "missing", fmt(m.evBlocked, { n: blocked }), "/equipment")];
    return [late ? ev(key, "review", fmt(m.evLate, { n: late }), "/equipment") : ev(key, "ok", fmt(m.evOk, { n: new Set(list.map((x) => x.equipmentId)).size }), "/equipment")];
  },

  /** Revisionsmappen: läget för allt som görs regelbundet, och det som gjordes under perioden. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const range = exportRange(ctx);
    const active = (await loadEquipment(ctx.warnDays, undefined, { active: true })).active;
    const result = (r: string) => (r === "failed" ? m.resultFailed : m.resultOk);
    const records = active.flatMap((e) => e.checks.flatMap((c) => c.records.filter((r) => r.doneAt >= range.gte && r.doneAt < range.lt))).sort((a, b) => a.doneAt.getTime() - b.doneAt.getTime());
    return [
      {
        name: m.exFile,
        columns: exportColumns(m.exCols, [34, 18, 22, 16, 10, 14, 14, 14, 16, 20, 20, 20]),
        rows: active.flatMap((e) => e.checks.map((c) => [e.label, e.place?.name ?? null, c.name, everyText(c.months, c.every, m), c.blocks ? m.exYes : m.exNo, c.latest?.doneAt ?? null, c.latest ? result(c.latest.result) : null, c.latest?.nextAt ?? null, statusWord(c.state.kind, m), e.maker || null, e.model || null, e.serial || null])),
      },
      { name: m.exFileRecords, columns: exportColumns(m.exColsRecords, [13, 34, 22, 14, 50, 40, 22, 34]), rows: records.map((r) => [r.doneAt, r.equipmentName, r.checkName, result(r.result), r.note || null, r.location || null, r.doneByName || null, r.file?.name ?? null]) },
    ];
  },

  demo,
};
