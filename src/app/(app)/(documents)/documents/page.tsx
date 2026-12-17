import { isExtended } from "@/core/levels";
import { startDue } from "@/modules/documents/start-due";
import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso, toIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/documents/messages";
import { counts, pendingVersions, registerRows, warnDaysFor } from "@/modules/documents/store";
import { stageLabel } from "@/modules/documents/rules";
import { requireModule } from "@/modules/guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

const STATUSES = ["all", "late", "soon", "planned"] as const;
type StatusFilter = (typeof STATUSES)[number];

type Props = { searchParams: Promise<{ q?: string; area?: string; type?: string; status?: string; obsolete?: string }> };

/** Dokumentregistret: alla dokument med gällande version, det som brådskar först. */
export default async function DocumentsPage({ searchParams }: Props) {
  const user = await requireModule("documents");
  const { lang } = await getT();
  const m = messages[lang];
  const sp = await searchParams;
  const status: StatusFilter = STATUSES.includes(sp.status as StatusFilter) ? (sp.status as StatusFilter) : "all";
  const q = (sp.q ?? "").trim().slice(0, 100);
  const obsolete = sp.obsolete === "1";
  const now = new Date();
  const { rows, all, areas, types, warnDays, waiting } = await withUnit(user.unitId, async () => {
    await startDue();
    const warnDays = await warnDaysFor(user.unitId);
    const filter = { q, areaId: sp.area, typeId: sp.type, obsolete };
    return {
      warnDays,
      // Antalen på knapparna gäller sökningen, oavsett vilket läge som är valt.
      all: await registerRows(warnDays, m, filter),
      rows: await registerRows(warnDays, m, { ...filter, status }),
      areas: await prisma.documentArea.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
      types: await prisma.documentType.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
      waiting: await pendingVersions(),
    };
  });
  const n = counts(all);
  const total = await withUnit(user.unitId, async () => counts(await registerRows(warnDays, m)));
  const labels: Record<StatusFilter, string> = { all: m.filterAll, late: m.filterLate, soon: m.filterSoon, planned: m.filterPlanned };
  const number: Record<StatusFilter, number> = { all: n.all, late: n.late, soon: n.soon, planned: n.planned };
  // Länkarna behåller sökningen och de andra valen.
  const href = (next: StatusFilter) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (sp.area) p.set("area", sp.area);
    if (sp.type) p.set("type", sp.type);
    if (obsolete) p.set("obsolete", "1");
    if (next !== "all") p.set("status", next);
    const s = p.toString();
    return s ? `/documents?${s}` : "/documents";
  };

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={total.all ? fmt(m.summary, { n: total.all, late: total.late, soon: total.soon, days: warnDays }) : m.summaryEmpty}>
        {isAdmin(user.role) && <Link href="/documents/settings" className="btn-on-fade">{m.settingsLink}</Link>}
        {canWrite(user.role) && <Link href="/documents/new" className="btn-light">{m.newDocument}</Link>}
      </Hero>

      {isExtended(user, "documents") && (
        <p className="print-only rounded-2xl border border-line p-3 text-sm"><strong>{m.uncontrolled}.</strong> {fmt(m.uncontrolledLine, { date: toIso(now) })}</p>
      )}

      {waiting.length > 0 && (
        <section aria-labelledby="docs-waiting-title" className="card flex flex-col gap-3 p-6">
          <h2 id="docs-waiting-title" className="h2">{m.waitingTitle}</h2>
          <p className="text-sm text-muted">{m.waitingLead}</p>
          <ul className="flex flex-col">
            {waiting.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line py-2 first:border-t-0">
                <span className="min-w-0">
                  <Link href={`/documents/${w.document.id}`} className="font-semibold hover:underline">{fmt(m.waitingLine, { code: w.document.code, title: w.document.title, v: w.version })}</Link>
                  <small className="block text-xs text-muted">{fmt(m.writtenBy, { name: w.createdBy?.name ?? "–" })}{w.stage === "scheduled" && <> · {fmt(m.waitingFrom, { date: toIso(w.signedAt) })}</>}</small>
                </span>
                <Chip tone={w.stage === "review" ? "warn" : w.stage === "scheduled" ? "ok" : "neutral"}>{stageLabel(w.stage, m)}</Chip>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form action="/documents" role="search" className="no-print card flex flex-wrap items-end gap-3 p-4">
        {status !== "all" && <input type="hidden" name="status" value={status} />}
        <div className="min-w-0 flex-[2_1_220px]">
          <label htmlFor="doc-q" className="label">{m.searchLabel}</label>
          <input id="doc-q" name="q" type="search" defaultValue={q} maxLength={100} className="field" />
        </div>
        <div className="min-w-0 flex-[1_1_150px]">
          <label htmlFor="doc-f-area" className="label">{m.area}</label>
          <select id="doc-f-area" name="area" defaultValue={sp.area ?? ""} className="field">
            <option value="">{m.allAreas}</option>
            {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div className="min-w-0 flex-[1_1_150px]">
          <label htmlFor="doc-f-type" className="label">{m.type}</label>
          <select id="doc-f-type" name="type" defaultValue={sp.type ?? ""} className="field">
            <option value="">{m.allTypes}</option>
            {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <label className="flex min-h-12 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" name="obsolete" value="1" defaultChecked={obsolete} className="size-5 accent-[var(--color-brand)]" />
          {m.showObsolete}
        </label>
        <button type="submit" className="btn-secondary">{m.searchButton}</button>
      </form>

      <nav aria-label={m.show} className="no-print flex flex-wrap items-center gap-2">
        {STATUSES.map((f) => {
          const on = f === status;
          return (
            <Link
              key={f}
              href={href(f)}
              aria-current={on ? "page" : undefined}
              className={`flex min-h-12 items-center rounded-full border px-4 text-sm font-semibold ${on ? "bg-fade shadow-brand on-fade border-transparent text-on-brand" : "border-control bg-card text-ink hover:bg-surface-2"}`}
            >
              {labels[f]} ({number[f]})
            </Link>
          );
        })}
        {/* Excel (docs/excel.md): alla får ta ut registret, den ansvariga läser in. */}
        <span className="ml-auto flex flex-wrap gap-x-5">
          {isAdmin(user.role) && <Link href="/documents/import" className="btn-text text-sm">{m.importLink}</Link>}
          {total.all > 0 && <a href="/documents/export" className="btn-text text-sm">{m.exportLink}</a>}
        </span>
      </nav>

      <section className="card p-6">
        {rows.length === 0 ? (
          <p className="py-4 text-center text-muted">{total.all ? m.empty : m.emptyStart}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse md:min-w-[640px] text-sm leading-5">
              <thead>
                <tr className="bg-fade-soft text-left text-brand-deep">
                  <th className="rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.colDocument}</th>
                  <th className="hidden px-2 py-2.5 font-semibold md:px-3 md:table-cell">{m.area}</th>
                  <th className="hidden px-2 py-2.5 font-semibold md:px-3 md:table-cell">{m.colOwner}</th>
                  <th className="px-2 py-2.5 font-semibold md:px-3">{m.colReview}</th>
                  <th className="rounded-r-xl px-2 py-2.5 font-semibold md:px-3">{m.colStatus}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={`${r.id}-${r.version}`} className="border-t border-line first:border-t-0">
                    <td className="px-2 py-3.5 md:px-3">
                      <Link href={`/documents/${r.id}`} className="block font-semibold hover:underline">{r.title}</Link>
                      <small className="text-xs text-muted">{fmt(m.versionOf, { code: r.code, v: r.version })} · {r.type}{r.external && ` · ${m.externalChip}`}</small>
                      {/* På mobilen ryms inte alla kolumner: område och ägare står under titeln. */}
                      <small className="block text-xs text-muted md:hidden">{r.area} · {r.owner ?? m.noOwner}</small>
                    </td>
                    <td className="hidden px-2 py-3.5 md:px-3 md:table-cell">{r.area}</td>
                    <td className="hidden px-2 py-3.5 md:px-3 md:table-cell">{r.owner ?? m.noOwner}</td>
                    <td className="px-2 py-3.5 md:px-3 whitespace-nowrap">{r.obsoleteAt ? fmt(m.obsoleteSince, { date: r.obsoleteAt }) : formatDay(fromIso(r.reviewAt), now, lang)}</td>
                    <td className="px-2 py-3.5 md:px-3"><Chip tone={r.status.tone}>{r.status.label}</Chip></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
