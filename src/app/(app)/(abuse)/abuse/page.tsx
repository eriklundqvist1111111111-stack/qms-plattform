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
import { messages } from "@/modules/abuse/messages";
import { mustInvestigate, stageLabel } from "@/modules/abuse/rules";
import { loadCases, openCounts, planStatus, warnDaysFor } from "@/modules/abuse/store";
import { requireModule } from "@/modules/guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/**
 * Kränkande behandling: vad personalen gör, årets plan, och ärendena. Bara den ansvariga ser ärendena: de
 * handlar om barn, även om inga namn står där. Alla som kan skriva kan rapportera.
 */
export default async function AbusePage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const user = await requireModule("abuse");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const all = (await searchParams).all === "1";
  const admin = isAdmin(user.role);
  const { cases, open, plan } = await withUnit(user.unitId, async () => ({
    cases: admin ? await loadCases({ all }, now) : [],
    open: await openCounts(now),
    plan: await planStatus(await warnDaysFor(user.unitId)),
  }));
  const day = (d: Date) => formatDay(d, now, lang);
  const planLine = plan.kind === "never" ? m.planNever : fmt(m.planAdoptedShort, { day: formatDay(fromIso(plan.adoptedAt), now, lang) });

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={`${admin ? (open.n ? fmt(m.summaryOpen, open) : m.summaryNone) : ""} ${planLine}`.trim()}>
        <Link href="/abuse/plan" className="btn-on-fade">{m.planOpen}</Link>
        {canWrite(user.role) && <Link href="/abuse/new" className="btn-light">{m.report}</Link>}
      </Hero>

      <section aria-labelledby="abuse-rule-title" className="card flex flex-col gap-3 p-6">
        <h2 id="abuse-rule-title" className="h2">{m.ruleTitle}</h2>
        <ol className="flex list-decimal flex-col gap-2 pl-6 leading-relaxed marker:font-semibold">
          {[m.rule1, m.rule2, m.rule3, m.rule4].map((r) => <li key={r}>{r}</li>)}
        </ol>
        <p className="text-sm text-muted">{m.ruleSource}</p>
      </section>

      <section aria-labelledby="abuse-cases-title" className="card flex flex-col gap-3 p-6">
        <h2 id="abuse-cases-title" className="h2">{m.casesTitle}</h2>
        {!admin ? (
          <p className="text-muted">{m.casesOnlyAdmin}</p>
        ) : cases.length === 0 ? (
          <p className="text-muted">{all ? m.casesEmpty : m.summaryNone}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {cases.map((c) => (
              <li key={c.id} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Link href={`/abuse/${c.id}`} className="flex min-h-12 items-center font-semibold text-brand-text underline">{fmt(m.caseNo, { n: c.number })}</Link>
                  <Chip tone={c.stage === "closed" ? "ok" : c.late ? "danger" : "brand"}>{stageLabel(c.stage, m)}</Chip>
                  {c.late && <Chip tone="danger">{m.late}</Chip>}
                  {mustInvestigate(c) && c.stage !== "closed" && <span className="text-sm text-muted">{[c.serious ? m.mustSerious : "", c.byStaff ? m.mustStaff : ""].filter(Boolean).join(" · ")}</span>}
                </div>
                <p className="text-sm text-muted">{[fmt(m.caseLine, { day: day(c.createdAt), name: c.reporter || m.someone }), c.due && c.stage !== "closed" ? fmt(c.late ? m.dueLate : m.dueLine, { day: day(c.due) }) : ""].filter(Boolean).join(" ")}</p>
              </li>
            ))}
          </ul>
        )}
        {admin && <Link href={all ? "/abuse" : "/abuse?all=1"} className="flex min-h-12 items-center self-start text-sm font-semibold text-brand-text underline">{all ? m.hideClosed : m.showClosed}</Link>}
      </section>
    </>
  );
}
