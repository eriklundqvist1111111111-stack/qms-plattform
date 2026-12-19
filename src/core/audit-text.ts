/**
 * Gör en rad i ändringsloggen begriplig: en mening om vad som hände och vilka fält som ändrades,
 * från → till. Ren funktion, så att den går att testa utan databas.
 */
import { dayKey, formatStamp } from "./format";
import { fmt, type Messages } from "./i18n";
import { FONTS, type FontKey } from "./theme";

type Json = Record<string, unknown>;

export type AuditEntry = {
  tableName: string;
  operation: string;
  oldData: unknown;
  newData: unknown;
  context: unknown;
};

export type Change = { field: string; from: string; to: string };

export type AuditText = { title: string; changes: Change[] };

export type AuditWords = {
  m: Messages["audit"];
  roles: Messages["roles"];
  languages: { SV: string; EN: string };
  onOff: { on: string; off: string };
  /** Modulens namn för en nyckel (registret ligger utanför grunden). */
  moduleName: (key: string) => string;
  /** Paketets namn och guidens fråga för en nyckel (paketen ligger utanför grunden). Utan dem visas nyckeln. */
  packName?: (key: string) => string;
  guideQuestion?: (key: string) => string;
  /** Modulernas egna tabeller: meningen, fältens namn och hur ett värde visas. Null = inte modulens tabell. */
  describeModule?: (entry: AuditEntry) => ModuleAudit | null;
};

export type ModuleAudit = {
  title: string;
  labels: Record<string, string>;
  /** Fält som inte visas (utöver grundens). */
  hidden?: string[];
  /** Värden att lägga till eller byta ut före och efter, t.ex. ett namn i stället för ett id. */
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  /** Hur ett visst fält visas. Annars visas det som i grunden. */
  show?: (field: string, value: unknown) => string | undefined;
};

/** Fält som inte visas: id:n och tekniska tidsstämplar. Ansvarig visas med namn (från context). */
const HIDDEN = new Set(["id", "companyId", "unitId", "accountId", "userId", "createdAt", "isDemo", "responsibleId", "doneById", "sourceKey", "questionKey", "answeredById", "deletedAt", "deletedByName", "included"]);

/** Ordningen fälten visas i. Övriga kommer sist. */
const ORDER = ["name", "title", "why", "email", "role", "active", "password", "language", "warnDays", "modules", "access", "themeBrand", "themeFrom", "themeTo", "themeAccent", "themeFont", "logoAt", "notifyReminders", "notifyWeekly", "notifyReports", "responsible", "dueDate", "doneAt", "doneComment", "source", "priority", "expiresAt"];

/** Det som redan står i meningen visas inte en gång till när något läggs till eller tas bort. */
const IN_TITLE: Record<string, string[]> = { Company: ["name"], Unit: ["name"], Account: ["email"], User: ["name", "role"], ReadLink: ["name"], Action: ["title"], Place: ["name"], GuideAnswer: ["value"] };

/** Förvalda värden visas inte när något läggs till. */
const DEFAULTS: Record<string, unknown> = { priority: 2, source: "manual", active: true };

const NONE = "–";

const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? { ...(v as Json) } : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Databasen sparar tider utan tidszon, i UTC. */
function asDate(v: string): Date {
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : `${v}Z`);
}

function label(field: string, m: Messages["audit"]): string {
  const key = `field${field.charAt(0).toUpperCase()}${field.slice(1)}`;
  return (m as Record<string, string>)[key] ?? field;
}

/** Ett värde i klartext. */
export function show(field: string, v: unknown, w: AuditWords): string {
  // Kundens läge (docs/kunder.md). Modulernas egna lägen visas av modulen själv, före det här.
  if (field === "status" && typeof v === "string" && (w.m as Record<string, string>)[`status${v}`]) return (w.m as Record<string, string>)[`status${v}`]!;
  // Nivån per modul (src/core/levels.ts): "Avvikelser och rapporter: Utökad".
  if (field === "levels") {
    const keys = Object.keys(obj(v));
    return keys.length ? keys.map((k) => `${w.moduleName(k)}: ${w.m.levelExtended}`).join(", ") : w.m.levelsNone;
  }
  if (field === "modules" && Array.isArray(v)) return v.length ? v.map((k) => w.moduleName(String(k))).join(", ") : w.m.valueNone;
  if (field === "access") {
    // Behörighet per roll: "Personal: Leverantörer ser inte; Läsare: Dokument ser inte".
    const levels = { none: w.m.accessNone, read: w.m.accessRead, write: w.m.accessWrite } as Record<string, string>;
    const rows = Object.entries(obj(v)).flatMap(([role, row]) => {
      const parts = Object.entries(obj(row)).map(([key, level]) => `${w.moduleName(key)} ${levels[String(level)] ?? String(level)}`);
      return parts.length ? [`${(w.roles as Record<string, string>)[role] ?? role}: ${parts.join(", ")}`] : [];
    });
    return rows.length ? rows.join("; ") : w.m.accessDefault;
  }
  if (v === null || v === undefined || v === "") return NONE;
  if (field === "role" && typeof v === "string") return (w.roles as Record<string, string>)[v] ?? v;
  if (field === "language" && typeof v === "string") return (w.languages as Record<string, string>)[v] ?? v;
  if (field === "active") return v ? w.onOff.on : w.onOff.off;
  if (field === "password") return w.m.valueChanged;
  if (field === "themeFont" && typeof v === "string") return FONTS[v as FontKey]?.label ?? v;
  if (field === "source") return v === "manual" ? w.m.valueManual : v === "guide" ? w.m.valueGuide : w.moduleName(String(v));
  if (field === "pack" && typeof v === "string") return w.packName?.(v) ?? v;
  if (field === "value" && typeof v === "string" && ["YES", "NO", "UNSURE"].includes(v)) return v === "YES" ? w.m.valueYes : v === "NO" ? w.m.valueNo : w.m.valueUnsure;
  if (field === "dueDate" && typeof v === "string") return dayKey(asDate(v));
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return formatStamp(asDate(v));
  if (typeof v === "boolean") return v ? w.m.valueYes : w.m.valueNo;
  return String(v);
}

/** Fälten som ändrades (eller alla fält, när något lades till eller togs bort). */
export function changes(entry: AuditEntry, w: AuditWords): Change[] {
  const mod = w.describeModule?.(entry) ?? null;
  const before = { ...obj(entry.oldData), ...(entry.operation === "INSERT" ? {} : mod?.before) };
  const after = { ...obj(entry.newData), ...(entry.operation === "DELETE" ? {} : mod?.after) };
  const ctx = obj(entry.context);
  const op = entry.operation;
  // Företagets utseende sparas som en uppsättning: visa varje val för sig.
  if (entry.tableName === "Company") {
    for (const side of [before, after]) {
      if (!("theme" in side)) continue;
      const t = obj(side.theme);
      Object.assign(side, { themeBrand: t.brand, themeFrom: t.from, themeTo: t.to, themeAccent: t.accent, themeFont: t.font });
      delete side.theme;
    }
  }
  if (entry.tableName === "Action") {
    if (op === "UPDATE") before.responsible = ctx.oldResponsible;
    if (op === "DELETE") before.responsible = ctx.responsible;
    if (op !== "DELETE") after.responsible = ctx.responsible;
  }
  const rank = (k: string) => (ORDER.indexOf(k) + 1 || ORDER.length + 1);
  const hidden = new Set([...HIDDEN, ...(mod?.hidden ?? []), ...(entry.tableName === "GuideAnswer" ? ["updatedAt"] : []), ...(entry.tableName === "StoredFile" ? ["key", "sha256", "kind", "name", "type", "size", "uploadedById", "uploadedByName", "purgedAt"] : [])]);
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => !hidden.has(k)).sort((a, b) => rank(a) - rank(b));
  const display = (k: string, v: unknown) => mod?.show?.(k, v) ?? show(k, v, w);
  const inTitle = op === "UPDATE" ? [] : (IN_TITLE[entry.tableName] ?? []);
  const out: Change[] = [];
  for (const k of keys) {
    if (inTitle.includes(k)) continue;
    if (op === "INSERT" && k in DEFAULTS && after[k] === DEFAULTS[k]) continue;
    const from = display(k, before[k]);
    const to = display(k, after[k]);
    if (op === "UPDATE" && from === to) continue;
    // Något nytt eller borttaget: tomma fält visas inte.
    if (op === "INSERT" && (to === NONE || (k === "modules" && to === w.m.valueNone))) continue;
    if (op === "DELETE" && (from === NONE || (k === "modules" && from === w.m.valueNone))) continue;
    out.push({ field: mod?.labels[k] ?? label(k, w.m), from: op === "INSERT" ? "" : from, to: op === "DELETE" ? "" : to });
  }
  return out;
}

/** En mening om vad som hände. */
export function title(entry: AuditEntry, w: AuditWords): string {
  const mod = w.describeModule?.(entry);
  if (mod) return mod.title;
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const r = op === "DELETE" ? o : n;
  const ctx = obj(entry.context);
  const m = w.m;
  switch (entry.tableName) {
    case "Company":
      // Avtalet (src/core/plan.ts): ägaren ändrade vad som ingår. Modulerna som stängdes av står bland ändringarna.
      if (op === "UPDATE" && JSON.stringify(o.included ?? null) !== JSON.stringify(n.included ?? null)) return m.companyPlan;
      if (op === "UPDATE" && o.status !== n.status && typeof n.status === "string") return (m as Record<string, string>)[`companyStatus_${n.status}`] ?? m.companyChanged;
      return op === "INSERT" ? fmt(m.companyCreated, { name: s(r.name) }) : op === "DELETE" ? fmt(m.companyRemoved, { name: s(r.name) }) : m.companyChanged;
    case "Unit":
      if (op === "UPDATE" && n.lastExportAt && o.lastExportAt !== n.lastExportAt) return fmt(m.unitExported, { name: s(r.name) });
      return fmt(op === "INSERT" ? m.unitCreated : op === "DELETE" ? m.unitRemoved : m.unitChanged, { name: s(r.name) });
    case "Account": {
      const email = s(r.email);
      if (op === "INSERT") return fmt(m.accountCreated, { email });
      if (op === "DELETE") return fmt(m.accountRemoved, { email });
      if (!o.twoStepAt && n.twoStepAt) return fmt(m.twoStepOn, { email });
      if (o.twoStepAt && !n.twoStepAt) return fmt(m.twoStepOff, { email });
      return fmt(n.password === "changed" ? m.passwordChosen : m.accountChanged, { email });
    }
    case "User": {
      const name = s(r.name);
      if (op === "INSERT") return fmt(m.userAdded, { name, role: show("role", r.role, w) });
      if (op === "DELETE") return fmt(m.userRemoved, { name });
      if (o.active === true && n.active === false) return fmt(m.userOff, { name });
      if (o.active === false && n.active === true) return fmt(m.userOn, { name });
      return fmt(m.userChanged, { name });
    }
    case "Invitation":
      if (r.reset === true) return fmt(op === "INSERT" ? m.passwordLinkCreated : m.passwordLinkGone, { name: s(ctx.user) || m.someone });
      return fmt(op === "INSERT" ? m.inviteCreated : m.inviteGone, { name: s(ctx.user) || m.someone });
    case "ReadLink": {
      const name = s(r.name);
      if (op === "INSERT") return fmt(m.readLinkCreated, { name });
      if (op === "DELETE") return fmt(m.readLinkRemoved, { name });
      if (!o.revokedAt && n.revokedAt) return fmt(m.readLinkRevoked, { name });
      return fmt(o.uses !== n.uses ? m.readLinkOpened : m.readLinkChanged, { name });
    }
    case "Action": {
      const t = `"${s(r.title)}"`;
      if (op === "INSERT") return fmt(m.actionAdded, { title: t });
      if (op === "DELETE") return fmt(o.deletedAt ? m.actionPurged : m.actionRemoved, { title: t });
      if (!o.deletedAt && n.deletedAt) return fmt(m.actionRemoved, { title: t });
      if (o.deletedAt && !n.deletedAt) return fmt(m.actionRestored, { title: t });
      if (!o.doneAt && n.doneAt) return fmt(m.actionDone, { title: t });
      if (o.doneAt && !n.doneAt) return fmt(m.actionReopened, { title: t });
      return fmt(m.actionChanged, { title: t });
    }
    case "StoredFile": {
      // Registret över uppladdade filer (docs/fillagring.md). Var filen ligger visas aldrig.
      const name = s(r.name);
      if (op === "INSERT") return fmt(m.storedStored, { name });
      if (op === "DELETE") return fmt(m.storedRemoved, { name });
      if (!o.purgedAt && n.purgedAt) return fmt(m.storedPurged, { name });
      if (!o.deletedAt && n.deletedAt) return fmt(m.storedDeleted, { name });
      return fmt(m.storedChecksum, { name });
    }
    case "Place": {
      const name = s(r.name);
      if (op === "INSERT") return fmt(m.placeAdded, { name });
      if (op === "DELETE") return fmt(m.placeRemoved, { name });
      if (o.active === true && n.active === false) return fmt(m.placeOff, { name });
      if (o.active === false && n.active === true) return fmt(m.placeOn, { name });
      return fmt(m.placeChanged, { name });
    }
    case "GuideAnswer": {
      const question = `"${w.guideQuestion?.(s(r.questionKey)) ?? s(r.questionKey)}"`;
      if (op === "INSERT") return fmt(m.guideAnswered, { value: show("value", r.value, w), question });
      return fmt(op === "DELETE" ? m.guideRemoved : m.guideChanged, { question });
    }
    default:
      return fmt(m.other, { op, table: entry.tableName });
  }
}

export function describe(entry: AuditEntry, w: AuditWords): AuditText {
  return { title: title(entry, w), changes: changes(entry, w) };
}
