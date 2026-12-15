import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Fold } from "@/components/app/fold";
import { Hero } from "@/components/app/hero";
import { formatStamp } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isModuleOn } from "@/core/modules";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/deliveries/messages";
import { countBad, LIST_DAYS, problems, readingsLine } from "@/modules/deliveries/rules";
import { listSince, loadDeliveries, loadPlaces } from "@/modules/deliveries/store";
import { requireModule } from "@/modules/guard";
import { issueReceiver } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";
import { PlacesForm } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Leveranserna: de som är mottagna de senaste trettio dagarna, och var de tas emot via QR-koden. */
export default async function DeliveriesPage() {
  const user = await requireModule("deliveries");
  const { lang } = await getT();
  const m = messages[lang];
  const admin = isAdmin(user.role);
  const { list, places } = await withUnit(user.unitId, async () => ({ list: await loadDeliveries(listSince()), places: await loadPlaces() }));
  const n = countBad(list);
  const chosen = places.filter((p) => p.chosen);
  const issueHref = (issue: { kind: string; id: string }) => (issue.kind === "action" ? `/plan#a-${issue.id}` : isModuleOn(MODULES, user, issue.kind) ? `/${issue.kind}/${issue.id}` : null);

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={list.length === 0 ? m.summaryEmpty : fmt(m.summary, { days: LIST_DAYS, ...n })}>
        {list.length > 0 && <Link href="/deliveries/print" className="btn-on-fade">{m.printOpen}</Link>}
        {canWrite(user.role) && <Link href="/deliveries/new" className="btn-light">{m.newDelivery}</Link>}
      </Hero>
      <p className="text-muted">{issueReceiver(user) ? m.leadIssue : m.leadAction}</p>

      <section aria-labelledby="deliveries-places-title" className="card flex flex-col gap-2 p-6">
        <h2 id="deliveries-places-title" className="h2">{m.placesTitle}</h2>
        {places.length === 0 ? (
          <p className="text-muted">{m.placesNone}</p>
        ) : (
          <>
            <p>{chosen.length ? fmt(m.placesNow, { places: chosen.map((p) => p.name).join(", ") }) : m.placesAll}</p>
            {admin && (
              <Fold small summary={m.placesChange}>
                <p className="pb-2 text-sm text-muted">{m.placesLead}</p>
                <PlacesForm m={m} places={places} />
              </Fold>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="deliveries-list-title" className="card flex flex-col gap-3 p-6">
        <h2 id="deliveries-list-title" className="h2">{fmt(m.listTitle, { days: LIST_DAYS })}</h2>
        {list.length === 0 ? (
          <p className="text-muted">{m.empty}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {list.map((d) => {
              const href = d.issue ? issueHref(d.issue) : null;
              const wrong = d.ok ? [] : problems({ readings: d.readings, checks: d.checks, outcome: d.outcome === "part" || d.outcome === "none" ? d.outcome : "all" }, m, lang);
              return (
                <li key={d.id} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Link href={`/deliveries/${d.id}`} className="flex min-h-12 items-center font-semibold text-brand-text underline">{d.supplierName}</Link>
                    <Chip tone={d.ok ? "ok" : "warn"}>{d.ok ? m.stOk : m.stBad}</Chip>
                    <span className="text-sm text-muted">{formatStamp(d.receivedAt)}</span>
                  </div>
                  {(d.what || d.readings.length > 0) && <p className="text-sm">{[d.what, readingsLine(d.readings, lang)].filter(Boolean).join(" · ")}</p>}
                  {wrong.length > 0 && <p className="text-sm font-semibold">{wrong.join(". ")}.</p>}
                  {d.issue && (href ? <Link href={href} className="self-start text-sm font-semibold text-brand-text underline">{fmt(m.became, { label: d.issue.label })}</Link> : <p className="text-sm">{fmt(m.became, { label: d.issue.label })}</p>)}
                  <p className="text-[13px] text-muted">{[fmt(m.rowBy, { name: d.by || m.someone }), d.source === "qr" ? m.viaQr : ""].filter(Boolean).join(" · ")}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
