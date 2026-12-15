/** Det allergenlistan hakar in i grunden: översikten, menyn, Året, påminnelserna, guiden, kravlistorna, revisionsmappen och ändringsloggen. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { fromIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { ev, exportColumns, exportDay, type ModuleHooks } from "../hooks";
import { allergenText } from "./list";
import { messages } from "./messages";
import { loadAllergens } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Meningen och fälten i ändringsloggen för rätterna och kontrollen. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  if (entry.tableName === "Dish") {
    const name = s((op === "DELETE" ? o : n).name);
    return {
      title: fmt(op === "INSERT" ? m.auditAdded : op === "DELETE" ? m.auditRemoved : m.auditChanged, { name }),
      labels: { name: m.fieldName, heading: m.fieldHeading, allergens: m.fieldAllergens, guestNote: m.fieldGuestNote },
      hidden: ["updatedAt", "createdAt", ...(op === "UPDATE" ? [] : ["name"])],
      show: (field, value) => (field === "allergens" && Array.isArray(value) ? allergenText(value.map(String), lang, m) : undefined),
    };
  }
  if (entry.tableName === "AllergenList") {
    // Kontrollen syns på att dagen har ändrats. Annars är det menyn som har ändrats sedan kontrollen.
    const reviewed = op === "UPDATE" && n.reviewedAt && n.reviewedAt !== o.reviewedAt;
    return {
      title: op === "INSERT" ? m.auditListCreated : reviewed ? m.auditReviewed : m.auditListChanged,
      labels: { reviewedByName: m.fieldReviewedBy },
      // Gästernas kod är ingen hemlighet, men den hör inte hemma i loggen.
      hidden: ["code", "reviewedAt", "reviewedById", "changedAt", "createdAt"],
    };
  }
  return null;
}

export const hooks: ModuleHooks = {
  /**
   * Listan ska kontrolleras: när menyn har ändrats (inom en vecka), var tredje månad, och första gången.
   * Det brådskar först när dagen har passerat.
   */
  async todo({ user, lang, now }) {
    const m = messages[lang];
    const { dishes, state } = await withUnit(user.unitId, () => loadAllergens(todayIso(now)));
    const day = (iso: string) => formatDay(fromIso(iso), now, lang);
    if (state.kind === "never") return [{ key: "allergens-never", title: m.todoNever, text: fmt(m.todoNeverText, { n: dishes.length }), href: "/allergens", urgent: false }];
    if (state.kind === "changed") return [{ key: "allergens-changed", title: m.todoChanged, text: fmt(state.late ? m.todoLate : m.todoBy, { day: day(state.nextAt!) }), href: "/allergens", urgent: state.late }];
    if (state.kind === "old") return [{ key: "allergens-old", title: m.todoOld, text: fmt(m.todoLate, { day: day(state.nextAt!) }), href: "/allergens", urgent: true }];
    return [];
  },

  /** Siffran i menyn: listan skulle ha kontrollerats. */
  async badge({ user, lang, now }) {
    const { state } = await withUnit(user.unitId, () => loadAllergens(todayIso(now)));
    return state.late ? { count: 1, label: messages[lang].badge, hot: true } : null;
  },

  /** Nästa kontroll står i Året, när listan har kontrollerats en gång. */
  async scheduled({ user, lang }) {
    const m = messages[lang];
    const { state } = await withUnit(user.unitId, () => loadAllergens());
    if (!state.nextAt) return null;
    return { title: m.yearTitle, items: [{ key: "allergens-review", name: m.yearName, detail: m.yearDetail, owner: null, nextAt: state.nextAt, href: "/allergens" }] };
  },

  async due(lang) {
    const m = messages[lang];
    const { state } = await loadAllergens();
    return state.nextAt ? [{ key: "allergens-review", ownerId: null, title: m.yearName, due: state.nextAt, source: m.title }] : [];
  },

  /** Guiden kan se att listan är kontrollerad och stämmer med menyn. */
  async facts() {
    return (await loadAllergens()).state.kind === "ok" ? ["allergens.reviewed"] : [];
  },

  audit,

  /** Underlaget till kravlistorna: att det finns en lista över allergenerna, och att den hålls aktuell. */
  async evidence({ lang }) {
    const m = messages[lang];
    const { dishes, state } = await loadAllergens();
    const key = "allergens.list";
    const n = dishes.length;
    const day = state.reviewedAt ? formatDay(fromIso(state.reviewedAt), new Date(), lang) : "";
    if (state.kind === "empty") return [ev(key, "missing", m.evEmpty, "/allergens")];
    if (state.kind === "never") return [ev(key, "review", fmt(m.evNever, { n }), "/allergens")];
    if (state.kind === "changed") return [ev(key, "review", fmt(m.evChanged, { n }), "/allergens")];
    if (state.kind === "old") return [ev(key, "review", fmt(m.evOld, { n, day }), "/allergens")];
    return [ev(key, "ok", fmt(m.evOk, { n, day }), "/allergens")];
  },

  /** Revisionsmappen: rätterna som de är i dag, med sina allergener. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const { dishes } = await loadAllergens();
    return [{ name: m.exFile, columns: exportColumns(m.exCols, [34, 20, 60, 40, 13]), rows: dishes.map((d) => [d.name, d.heading || null, allergenText(d.allergens, ctx.lang, m), d.guestNote || null, exportDay(d.updatedAt)]) }];
  },
};
