/** Det kontrollmodulen hakar in i grunden: översikten, menyn, platserna, Året, ändringsloggen och demon. */
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import type { AuditEntry, ModuleAudit } from "@/core/audit-text";
import { fromIso, toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { formatDay } from "@/core/format";
import { fmt, type Lang } from "@/core/i18n";
import { withUnit } from "@/core/scope";
import { ev, exportColumns, exportDay, exportRange, type ModuleHooks } from "../hooks";
import { messages } from "./messages";
import { intervalLabel, isDaily, nextDate, readResults, resultText } from "./rules";
import { demo } from "./setup";
import { checklistRows, counts, qrChecklists, warnDaysFor } from "./store";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** Meningen och fälten i ändringsloggen för checklistor och protokoll. */
function audit(entry: AuditEntry, lang: Lang): ModuleAudit | null {
  const m = messages[lang];
  const o = obj(entry.oldData);
  const n = obj(entry.newData);
  const op = entry.operation;
  const r = op === "DELETE" ? o : n;
  const ctx = obj(entry.context);
  if (entry.tableName === "Checklist") {
    const name = s(r.name);
    const same = (k: string) => JSON.stringify(o[k]) === JSON.stringify(n[k]);
    // När kontrollen görs flyttas bara nästa datum.
    const onlyNext = op === "UPDATE" && ["name", "note", "items", "interval", "ownerId", "placeId", "viaQr", "active"].every(same);
    const title =
      op === "INSERT" ? fmt(m.auditAdded, { name })
      : op === "DELETE" ? fmt(m.auditRemoved, { name })
      : o.active === true && n.active === false ? fmt(m.auditOff, { name })
      : o.active === false && n.active === true ? fmt(m.auditOn, { name })
      : fmt(onlyNext ? m.auditMoved : m.auditChanged, { name });
    return {
      title,
      labels: { name: m.name, note: m.note, items: m.itemsTitle, interval: m.interval, nextAt: m.nextAt, owner: m.owner, place: m.place, viaQr: m.viaQr, active: m.fieldActive },
      hidden: ["ownerId", "placeId", "updatedAt", ...(op === "UPDATE" ? [] : ["name"])],
      before: op === "UPDATE" ? { owner: ctx.oldOwner, place: ctx.oldPlace } : { owner: ctx.owner, place: ctx.place },
      after: { owner: ctx.owner, place: ctx.place },
      show: (field, value) => {
        if (field === "items" && Array.isArray(value)) return value.length ? value.join(" · ") : undefined;
        if (field === "interval" && typeof value === "string") return intervalLabel(value, m);
        if (field === "nextAt" && typeof value === "string") return value.slice(0, 10);
        if ((field === "viaQr" || field === "active") && typeof value === "boolean") return value ? m.yes : m.no;
        return undefined;
      },
    };
  }
  if (entry.tableName === "CheckRun") {
    return {
      title: fmt(op === "DELETE" ? m.auditRunRemoved : m.auditRun, { name: s(r.checklistName) }),
      labels: { doneAt: m.fieldDoneAt, doneBy: m.fieldDoneBy, doneByName: m.fieldDoneBy, source: m.fieldSource, placeName: m.place, note: m.runNote, results: m.fieldResults },
      hidden: ["checklistId", "checklistName", "doneById"],
      before: { doneBy: ctx.doneBy },
      after: { doneBy: ctx.doneBy },
      show: (field, value) => {
        if (field === "source" && value) return value === "qr" ? m.viaQrShort : m.viaApp;
        if (field !== "results") return undefined;
        // Protokollet i en rad: antalen, och bristerna i klartext.
        const results = readResults(value);
        const issues = results.filter((x) => x.result === "issue").map((x) => (x.note ? `${x.text} (${x.note})` : x.text));
        return `${resultText(results, m)}${issues.length ? `: ${issues.join(" · ")}` : ""}`;
      },
    };
  }
  return null;
}

export const hooks: ModuleHooks = {
  /** Försenade kontroller hör hemma överst på översikten. */
  async todo({ user, lang, now }) {
    const m = messages[lang];
    const rows = (await withUnit(user.unitId, async () => checklistRows(await warnDaysFor(user.unitId), m))).filter((r) => r.status.kind === "late");
    const first = rows[0];
    if (!first) return [];
    if (rows.length === 1) {
      return [{ key: `check-${first.id}`, title: fmt(m.todoOne, { name: first.name }), text: fmt(m.todoOneText, { day: formatDay(fromIso(first.nextAt), now, lang) }), href: `/checks/${first.id}`, urgent: true }];
    }
    return [{ key: "checks-late", title: fmt(m.todoMany, { n: rows.length }), text: `${rows.slice(0, 3).map((r) => r.name).join(", ")}${rows.length > 3 ? " …" : ""}`, href: "/checks", urgent: true }];
  },

  async badge({ user, lang }) {
    const m = messages[lang];
    const late = await withUnit(user.unitId, async () => counts(await checklistRows(await warnDaysFor(user.unitId), m)).late);
    return late ? { count: late, label: m.badgeLate, hot: true } : null;
  },

  /** Kontrollerna på översikten: den som ska göras först överst, högst fem rader. */
  async section({ user, lang, now }) {
    const m = messages[lang];
    const rows = (await withUnit(user.unitId, async () => checklistRows(await warnDaysFor(user.unitId), m))).slice(0, 5);
    return (
      <section aria-labelledby="checks-upcoming" className="card flex min-w-0 flex-col gap-4 p-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="checks-upcoming" className="h2">{m.sectionTitle}</h2>
          <Link href="/checks" className="text-sm font-semibold text-brand-text underline hover:text-brand-deep">{m.showAll}</Link>
        </div>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">{m.sectionEmpty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm leading-5 md:min-w-[560px]">
              <thead>
                <tr className="bg-fade-soft text-left text-brand-deep">
                  <th className="rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.colChecklist}</th>
                  <th className="hidden px-2 py-2.5 font-semibold md:table-cell md:px-3">{m.colOwner}</th>
                  <th className="px-2 py-2.5 font-semibold md:px-3">{m.colNext}</th>
                  <th className="rounded-r-xl px-2 py-2.5 font-semibold md:px-3">{m.colStatus}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-line first:border-t-0">
                    <td className="px-2 py-3.5 md:px-3">
                      <Link href={`/checks/${r.id}`} className="block font-semibold hover:underline">{r.name}</Link>
                      <small className="text-xs text-muted">{intervalLabel(r.interval, m)}</small>
                      <small className="block text-xs text-muted md:hidden">{r.owner ?? m.noOwner}</small>
                    </td>
                    <td className="hidden px-2 py-3.5 md:table-cell md:px-3">{r.owner ?? m.noOwner}</td>
                    <td className="px-2 py-3.5 whitespace-nowrap md:px-3">{formatDay(fromIso(r.nextAt), now, lang)}</td>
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

  /** Platsens QR-kod visar bara "Gör en kontroll" när det finns en kontroll att göra där. */
  async placeAvailable(place) {
    return (await withUnit(place.unitId, () => qrChecklists(place.id))).length > 0;
  },

  /** Kontrollerna i Året, när båda modulerna är på. */
  async scheduled({ user, lang }) {
    const m = messages[lang];
    const rows = await withUnit(user.unitId, async () => checklistRows(await warnDaysFor(user.unitId), m));
    // Det som görs varje dag hör inte hemma i Året.
    const items = rows.filter((r) => !isDaily(r.interval));
    if (items.length === 0) return null;
    return { title: m.yearTitle, items: items.map((r) => ({ key: r.id, name: r.name, detail: intervalLabel(r.interval, m), owner: r.owner, nextAt: r.nextAt, href: `/checks/${r.id}` })) };
  },

  /** Kontrollerna till påminnelserna, till den som ansvarar. Avstängda checklistor påminner inte. */
  async due(lang) {
    const m = messages[lang];
    const list = await prisma.checklist.findMany({ where: { active: true }, select: { id: true, name: true, nextAt: true, ownerId: true, interval: true } });
    // Det som görs varje dag påminner appen inte om via e-post.
    return list.filter((c) => !isDaily(c.interval)).map((c) => ({ key: `checklist:${c.id}`, ownerId: c.ownerId, title: c.name, due: toIso(c.nextAt), source: m.title }));
  },

  audit,

  /** Guiden kan se om det finns något inlagt. */
  async facts() {
    return (await prisma.checklist.count({ where: { active: true } })) > 0 ? ["checks.any"] : [];
  },

  /** Underlaget till kravlistorna: att arbetsmiljön och annat kontrolleras regelbundet. */
  async evidence({ lang, warnDays }) {
    const m = messages[lang];
    const c = counts(await checklistRows(warnDays, m));
    if (c.all === 0) return [ev("checks.done", "missing", m.evNone, "/checks")];
    return [c.late ? ev("checks.done", "review", fmt(m.evLate, { n: c.all, late: c.late }), "/checks") : ev("checks.done", "ok", fmt(m.evOk, { n: c.all }), "/checks")];
  },

  /** Revisionsmappen: kontrollerna som gjordes under perioden, med vad som var fel. */
  async exports(ctx) {
    const m = messages[ctx.lang];
    const runs = await prisma.checkRun.findMany({ where: { doneAt: exportRange(ctx) }, orderBy: { doneAt: "asc" } });
    return [{
      name: m.exFile,
      columns: exportColumns(m.exCols, [13, 34, 22, 18, 14, 10, 10, 60, 40]),
      rows: runs.map((r) => {
        const results = readResults(r.results);
        const issues = results.filter((x) => x.result === "issue");
        return [exportDay(r.doneAt), r.checklistName, r.doneByName || null, r.placeName || null, r.source === "qr" ? m.exViaQr : m.exViaApp, results.length, issues.length, issues.map((x) => (x.note ? `${x.text}: ${x.note}` : x.text)).join("; ") || null, r.note || null];
      }),
    }];
  },

  /**
   * Gemensamma underlag: checklistorna som används, med punkter och intervall. På den andra enheten läggs de
   * som saknas (efter namn) in, med nästa tillfälle räknat från i dag. Ansvarig och plats väljs där.
   */
  share: {
    async read(lang) {
      const lists = await prisma.checklist.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { name: true, note: true, items: true, interval: true } });
      return lists.length ? { label: messages[lang].shareLabel, detail: fmt(messages[lang].shareDetail, { n: lists.length }), data: lists } : null;
    },
    async write(db, data) {
      const lists = data as { name: string; note: string; items: string[]; interval: string }[];
      const have = new Set((await db.checklist.findMany({ select: { name: true } })).map((c) => c.name.toLowerCase()));
      const fresh = lists.filter((l) => !have.has(l.name.toLowerCase()));
      const today = todayIso();
      for (const l of fresh) await db.checklist.create({ data: { name: l.name, note: l.note, items: l.items, interval: l.interval, nextAt: fromIso(nextDate(today, l.interval)) } });
      return { added: fresh.length, skipped: lists.length - fresh.length };
    },
  },

  demo,
};
