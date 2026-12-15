/** Det krisplanen hakar in i grunden: översikten, menyn, Året, påminnelserna, guiden, kravlistorna, revisionsmappen, ändringsloggen och demon. */
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { fromIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { PACKS } from "@/packs/registry";
import { ev, exportColumns, type ModuleHooks } from "../hooks";
import { crisisContent } from "./content-for";
import { DEFAULT_CONTENT } from "./defaults";
import { messages } from "./messages";
import { NATIONAL_NUMBERS, shownRoutines } from "./rules";
import { demo } from "./setup";
import { crisisState, loadCrisis, warnDaysFor } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/**
 * Rubriken för en rutin, i vilket paket som helst. En nyckel betyder samma sak i alla paket: en rutin med
 * en annan rubrik får en egen nyckel (kökets `hot-ran`).
 */
function routineTitle(key: string, lang: Lang): string {
  for (const c of [DEFAULT_CONTENT, ...PACKS.flatMap((p) => (p.content.crisis ? [p.content.crisis] : []))]) {
    const r = c.routines.find((x) => x.key === key);
    if (r) return r.title[lang];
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
  switch (entry.tableName) {
    case "CrisisPlan":
      return {
        title: n.adoptedAt && n.adoptedAt !== o.adoptedAt ? m.auditAdopted : m.auditPlanChanged,
        labels: { adoptedAt: m.fieldAdoptedAt, adoptedByName: m.fieldAdoptedBy },
        hidden: ["adoptedById"],
        show: (field, value) => (field === "adoptedAt" && typeof value === "string" ? value.slice(0, 10) : undefined),
      };
    case "CrisisRoutine":
      return { title: fmt(op === "DELETE" ? m.auditRoutineReset : m.auditRoutine, { title: routineTitle(s(r.key), lang) }), labels: { steps: m.fieldSteps }, hidden: ["key"] };
    case "CrisisContact":
      return {
        title: fmt(op === "INSERT" ? m.auditContactAdded : op === "DELETE" ? m.auditContactRemoved : m.auditContactChanged, { label: s(r.label) }),
        labels: { label: m.fieldLabel, phone: m.fieldPhone },
        hidden: ["sort", ...(op === "UPDATE" ? [] : ["label"])],
      };
    default:
      return null;
  }
}

export const hooks: ModuleHooks = {
  /** En krisplan som skulle ha gåtts igenom syns på översikten, utan att brådska. */
  async todo({ user, lang, now }) {
    const m = messages[lang];
    const state = await withUnit(user.unitId, async () => crisisState(await warnDaysFor(user.unitId)));
    if (state.kind !== "late") return [];
    return [{ key: "crisis-review", title: m.todoLate, text: fmt(m.todoLateText, { day: formatDay(fromIso(state.nextAt), now, lang) }), href: "/crisis", urgent: false }];
  },

  async badge({ user, lang }) {
    const state = await withUnit(user.unitId, async () => crisisState(await warnDaysFor(user.unitId)));
    return state.kind === "late" ? { count: 1, label: messages[lang].badgeLate, hot: true } : null;
  },

  /** Nästa genomgång i Året, när båda modulerna är på. */
  async scheduled({ user, lang }) {
    const m = messages[lang];
    const state = await withUnit(user.unitId, async () => crisisState(await warnDaysFor(user.unitId)));
    if (state.kind === "never") return null;
    return { title: m.yearTitle, items: [{ key: "crisis-review", name: m.yearReview, detail: m.everyYear, owner: null, nextAt: state.nextAt, href: "/crisis" }] };
  },

  /** Samma datum till påminnelserna. Den har ingen egen ansvarig, så den kommer i veckans sammanfattning. */
  async due(lang) {
    const m = messages[lang];
    const state = await crisisState(0);
    return state.kind === "never" ? [] : [{ key: "crisis-review", ownerId: null, title: m.yearReview, due: state.nextAt, source: m.title }];
  },

  /** Guiden kan se att krisplanen är fastställd och inte har blivit för gammal. */
  async facts() {
    const state = await crisisState(0);
    return state.kind === "never" || state.kind === "late" ? [] : ["crisis.adopted"];
  },

  audit,

  /** Underlaget till kravlistorna: att det finns en fastställd krisplan som gås igenom varje år. */
  async evidence({ lang, pack, warnDays }) {
    const m = messages[lang];
    const key = "crisis.plan";
    const state = await crisisState(warnDays);
    if (state.kind === "never") return [ev(key, "missing", m.evNever, "/crisis")];
    const day = (iso: string) => formatDay(fromIso(iso), new Date(), lang);
    if (state.kind === "late") return [ev(key, "review", fmt(m.evLate, { day: day(state.nextAt) }), "/crisis")];
    const { contacts } = await loadCrisis();
    return [ev(key, "ok", fmt(m.evOk, { day: day(state.adoptedAt), routines: crisisContent(pack).routines.length, contacts: contacts.length }), "/crisis")];
  },

  /** Revisionsmappen: rutinerna som de är i dag, och telefonlistan. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const { saved, contacts } = await loadCrisis();
    const routines = shownRoutines(crisisContent(ctx.pack), saved, ctx.lang);
    return [
      { name: m.exFile, columns: exportColumns(m.exCols, [34, 110, 18]), rows: routines.map((r) => [r.title, r.steps.map((step, i) => `${i + 1}. ${step}`).join("\n"), r.own ? m.routineOwn : m.routineProposal]) },
      // Telefonlistan som den står på sidan och i utskriften: de egna numren först, och sedan de som alltid står med.
      { name: m.exFileContacts, columns: exportColumns(m.exColsContacts, [44, 22, 22]), rows: [...contacts.map((c) => [c.label, c.phone, m.exOwn]), ...NATIONAL_NUMBERS.map((n) => [n.label[ctx.lang], n.phone, m.exNational])] },
    ];
  },

  demo,
};
