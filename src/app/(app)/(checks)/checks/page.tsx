import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/checks/messages";
import { intervalLabel } from "@/modules/checks/rules";
import { checklistRows, counts, warnDaysFor } from "@/modules/checks/store";
import { requireModule } from "@/modules/guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Checklistorna: den som ska göras först överst, med knappen Gör kontrollen. */
export default async function ChecksPage() {
  const user = await requireModule("checks");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const { rows, warnDays } = await withUnit(user.unitId, async () => {
    const warnDays = await warnDaysFor(user.unitId);
    return { warnDays, rows: await checklistRows(warnDays, m) };
  });
  const n = counts(rows);
  const write = canWrite(user.role);
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={n.all ? fmt(m.summary, { n: n.all, late: n.late, soon: n.soon, days: warnDays }) : m.summaryEmpty}>
        {isAdmin(user.role) && <Link href="/checks/new" className="btn-light">{m.newChecklist}</Link>}
      </Hero>
      <section className="card p-6">
        {rows.length === 0 ? (
          <p className="py-4 text-center text-muted">{isAdmin(user.role) ? m.empty : m.emptyReader}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
                  <Link href={`/checks/${r.id}`} className="font-semibold break-words hover:underline">{r.name}</Link>
                  <span className="text-sm text-muted">{intervalLabel(r.interval, m)} · {r.owner ?? m.noOwner}{r.place ? ` · ${r.place}` : ""}</span>
                </div>
                <span className="text-sm whitespace-nowrap">{formatDay(fromIso(r.nextAt), now, lang)}</span>
                <Chip tone={r.status.tone}>{r.status.label}</Chip>
                {write && <Link href={`/checks/${r.id}/run`} className="btn-secondary">{m.doCheck}</Link>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
