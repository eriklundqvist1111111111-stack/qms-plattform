import type { Metadata } from "next";
import Link from "next/link";
import { Chip, type Tone } from "@/components/app/chip";
import { Fold } from "@/components/app/fold";
import { Hero } from "@/components/app/hero";
import { todayIso } from "@/core/dates";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { linkedTo } from "@/modules/hook-registry";
import { messages } from "@/modules/suppliers/messages";
import { countLinked, verdictLabel, verdictTone, type ReviewState } from "@/modules/suppliers/rules";
import { loadSuppliers, loadUsers, warnDaysFor } from "@/modules/suppliers/store";
import { SupplierForm } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Leverantörerna: vilka de är, läget för intyg och bedömning, och avvikelserna per leverantör. */
export default async function SuppliersPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const user = await requireModule("suppliers");
  const { lang } = await getT();
  const m = messages[lang];
  const all = (await searchParams).all === "1";
  const admin = isAdmin(user.role);
  const today = todayIso();
  const { data, warnDays, users, linked } = await withUnit(user.unitId, async () => {
    const warnDays = await warnDaysFor(user.unitId);
    // Det andra påslagna moduler har om leverantörerna, t.ex. avvikelserna. Finns ingen visas inget.
    return { data: await loadSuppliers(warnDays), warnDays, users: admin ? await loadUsers() : [], linked: await linkedTo(user, "suppliers", lang) };
  });
  const shown = all ? data.suppliers : data.active;
  const gone = data.suppliers.length - data.active.length;
  const n = data.active.length;

  /** Bedömningens läge som en platta: det som ska göras först, annars det senaste omdömet. */
  const reviewChip = (r: ReviewState): { tone: Tone; label: string } | null =>
    r.due === "late" ? { tone: "danger", label: m.reviewLate }
    : r.due === "never" ? { tone: "warn", label: m.notReviewed }
    : r.verdict ? { tone: verdictTone(r.verdict), label: verdictLabel(r.verdict, m) }
    : null;

  return (
    <>
      <Hero
        eyebrow={m.eyebrow}
        title={m.title}
        summary={n === 0 ? m.summaryEmpty : fmt(m.summary, { suppliers: n === 1 ? m.countSupplier : fmt(m.countSuppliers, { n }), expired: data.total.expired, soon: data.total.soon, days: warnDays, due: data.total.late + data.total.never })}
      />

      {admin && (
        <section className="card p-6">
          <Fold summary={`+ ${m.newSupplier}`} startOpen={data.suppliers.length === 0}>
            <SupplierForm m={m} users={users} />
          </Fold>
        </section>
      )}

      <section aria-labelledby="suppliers-list-title" className="card flex flex-col gap-3 p-6">
        <h2 id="suppliers-list-title" className="h2">{m.listTitle}</h2>
        {shown.length === 0 ? (
          <p className="text-muted">{admin ? m.empty : m.emptyReader}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {shown.map((s) => {
              const chip = reviewChip(s.review);
              return (
                <li key={s.id} className="flex flex-col gap-1.5 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Link href={`/suppliers/${s.id}`} className="flex min-h-12 items-center font-semibold text-brand-text underline">{s.name}</Link>
                    {s.critical && <Chip tone="info">{m.criticalChip}</Chip>}
                    {chip && <Chip tone={chip.tone}>{chip.label}</Chip>}
                    {!s.active && <Chip tone="neutral">{m.inactive}</Chip>}
                  </div>
                  {s.supplies && <p className="text-sm text-muted">{s.supplies}</p>}
                  {(s.expired > 0 || s.soon > 0) && (
                    <p className="flex flex-wrap gap-2">
                      {s.expired > 0 && <Chip tone="danger">{fmt(m.certsExpired, { n: s.expired })}</Chip>}
                      {s.soon > 0 && <Chip tone="brand">{fmt(m.certsSoon, { n: s.soon })}</Chip>}
                    </p>
                  )}
                  {linked.map((l) => {
                    const count = countLinked(l.rows.filter((r) => r.subjectId === s.id), today);
                    // En modul med egna ord (leveranserna) räknar det senaste året; annars gäller ärendenas: öppna oavsett ålder.
                    return count.year + count.open > 0 ? <p key={l.key} className="text-sm">{l.words ? fmt(l.words.line, { n: count.year, open: count.openYear }) : fmt(m.linkedLine, { title: l.title, n: count.year, open: count.open })}</p> : null;
                  })}
                </li>
              );
            })}
          </ul>
        )}
        {gone > 0 && <Link href={all ? "/suppliers" : "/suppliers?all=1"} className="flex min-h-12 items-center self-start text-sm font-semibold text-brand-text underline">{all ? m.hideInactive : m.showInactive}</Link>}
      </section>
    </>
  );
}
