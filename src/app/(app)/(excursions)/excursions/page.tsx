import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Fold } from "@/components/app/fold";
import { Hero } from "@/components/app/hero";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { excursionsContent } from "@/modules/excursions/content-for";
import { messages } from "@/modules/excursions/messages";
import { departItems, whenText } from "@/modules/excursions/rules";
import { loadOngoing, loadOwnChecks, loadRecent, loadSites } from "@/modules/excursions/store";
import { requireModule } from "@/modules/guard";
import { OwnChecksForm } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/**
 * Utflykter: de som pågår, utflyktsmålen med sina risker, kontrollen före avfärd och de senaste
 * utflykterna. Alla som kan skriva kan starta och avsluta en utflykt och lägga in mål.
 */
export default async function ExcursionsPage() {
  const user = await requireModule("excursions");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const write = canWrite(user.role);
  const { ongoing, sites, own, recent } = await withUnit(user.unitId, async () => ({ ongoing: await loadOngoing(now), sites: await loadSites(), own: await loadOwnChecks(), recent: await loadRecent(20, now) }));
  const checks = departItems(excursionsContent(user.pack), own, lang);
  const link = "flex min-h-12 items-center font-semibold text-brand-text underline";

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={`${ongoing.length ? fmt(m.summaryOngoing, { n: ongoing.length }) : m.summaryNone} ${fmt(m.sitesLine, { n: sites.length })}`}>
        {write && <Link href="/excursions/new" className="btn-light">{m.start}</Link>}
      </Hero>

      {ongoing.length > 0 && (
        <section aria-labelledby="ex-ongoing-title" className="card flex flex-col gap-3 p-6">
          <h2 id="ex-ongoing-title" className="h2">{m.ongoingTitle}</h2>
          <ul className="flex flex-col divide-y divide-line">
            {ongoing.map((e) => (
              <li key={e.id} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold">{e.siteName}</span>
                  <Chip tone={e.overdue ? "danger" : "brand"}>{e.overdue ? m.overdue : m.ongoing}</Chip>
                </div>
                <p className="text-sm text-muted">{fmt(m.ongoingLine, { children: e.children, adults: e.adults, time: whenText(e.startedAt, now, lang) })}</p>
                <Link href={`/excursions/${e.id}`} className={`${link} self-start`}>{write ? m.countIn : fmt(m.siteOpen, { name: e.siteName })}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="ex-how-title" className="card flex flex-col gap-3 p-6">
        <h2 id="ex-how-title" className="h2">{m.howTitle}</h2>
        <ol className="flex list-decimal flex-col gap-2 pl-6 leading-relaxed marker:font-semibold">
          {[m.how1, m.how2, m.how3, m.how4].map((r) => <li key={r}>{r}</li>)}
        </ol>
        <p className="text-sm text-muted">{m.howNote}</p>
      </section>

      <section aria-labelledby="ex-sites-title" className="card flex flex-col gap-3 p-6">
        <h2 id="ex-sites-title" className="h2">{m.sitesTitle}</h2>
        {sites.length === 0 ? (
          <p className="text-muted">{m.sitesEmpty}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {sites.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 py-2 first:pt-0 last:pb-0">
                {write ? <Link href={`/excursions/sites/${s.id}`} className={link}>{s.name}</Link> : <span className="flex min-h-12 items-center font-semibold">{s.name}</span>}
                <span className="text-sm text-muted">{s.hazards.length ? fmt(m.siteRisks, { n: s.hazards.length }) : m.siteNoRisks}</span>
              </li>
            ))}
          </ul>
        )}
        {write && <Link href="/excursions/sites/new" className="btn-secondary self-start">{m.siteAdd}</Link>}
      </section>

      <section aria-labelledby="ex-checks-title" className="card flex flex-col gap-3 p-6">
        <h2 id="ex-checks-title" className="h2">{m.checksTitle}</h2>
        <p className="text-muted">{m.checksLead}</p>
        <ul className="flex list-disc flex-col gap-1 pl-6 leading-relaxed">
          {checks.map((c) => <li key={c.key}>{c.label}</li>)}
        </ul>
        {isAdmin(user.role) && <Fold summary={m.ownEdit}><div className="max-w-xl pt-2"><OwnChecksForm m={m} own={own} /></div></Fold>}
      </section>

      <section aria-labelledby="ex-recent-title" className="card flex flex-col gap-3 p-6">
        <h2 id="ex-recent-title" className="h2">{m.recentTitle}</h2>
        {recent.length === 0 ? (
          <p className="text-muted">{m.recentEmpty}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {recent.map((e) => {
              const all = e.returnedChildren === e.children;
              return (
                <li key={e.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Link href={`/excursions/${e.id}`} className={link}>{e.siteName}</Link>
                    <Chip tone={all ? "ok" : "warn"}>{all ? m.countOk : fmt(m.countDiff, { returned: e.returnedChildren ?? 0, children: e.children })}</Chip>
                  </div>
                  <p className="text-sm text-muted">{fmt(m.recentLine, { day: formatDay(e.startedAt, now, lang), children: e.children, adults: e.adults })}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
