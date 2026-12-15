import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { formatStamp } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isModuleOn } from "@/core/modules";
import { valueText } from "@/core/numbers";
import { isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/deliveries/messages";
import { limitText, outcomeLabel } from "@/modules/deliveries/rules";
import { loadDelivery } from "@/modules/deliveries/store";
import { requireModule } from "@/modules/guard";
import { MODULES } from "@/modules/registry";
import { RemoveDelivery } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** En leverans: allt som kontrollerades, vad som gjordes och vad en anmärkning blev. */
export default async function DeliveryPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("deliveries");
  const { lang } = await getT();
  const m = messages[lang];
  const d = await withUnit(user.unitId, async () => loadDelivery(String((await params).id).slice(0, 40)));
  if (!d) notFound();
  const issueHref = !d.issue ? null : d.issue.kind === "action" ? `/plan#a-${d.issue.id}` : isModuleOn(MODULES, user, d.issue.kind) ? `/${d.issue.kind}/${d.issue.id}` : null;
  // Leverantörens sida finns bara när den modulen är på.
  const subjectHref = d.subjectKind && d.subjectId && isModuleOn(MODULES, user, d.subjectKind) ? `/${d.subjectKind}/${d.subjectId}` : null;
  const row = "flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0";
  const term = "text-sm font-semibold text-muted";

  return (
    <>
      <Hero eyebrow={m.title} title={fmt(m.detailTitle, { supplier: d.supplierName })} summary={formatStamp(d.receivedAt)}>
        <Link href="/deliveries" className="btn-on-fade">{m.back}</Link>
      </Hero>

      <section aria-label={m.colStatus} className="card flex flex-col gap-2 p-6">
        <p className="flex flex-wrap items-center gap-3">
          <Chip tone={d.ok ? "ok" : "warn"}>{d.ok ? m.stOk : m.stBad}</Chip>
          <span>{outcomeLabel(d.outcome, m)}</span>
        </p>
        {d.issue && (issueHref ? <p><Link href={issueHref} className="font-semibold text-brand-text underline">{fmt(m.became, { label: d.issue.label })}</Link></p> : <p>{fmt(m.became, { label: d.issue.label })}</p>)}
      </section>

      <section aria-label={m.colChecked} className="card p-6">
        <dl className="flex flex-col divide-y divide-line">
          <div className={row}>
            <dt className={term}>{m.fieldSupplier}</dt>
            <dd className="flex flex-wrap items-center gap-x-3">
              <span>{d.supplierName}</span>
              {subjectHref && <Link href={subjectHref} className="flex min-h-12 items-center text-sm font-semibold text-brand-text underline">{m.inRegister}</Link>}
            </dd>
          </div>
          {d.what && <div className={row}><dt className={term}>{m.fieldWhat}</dt><dd>{d.what}</dd></div>}
          {d.readings.length > 0 && (
            <div className={row}>
              <dt className={term}>{m.fieldReadings}</dt>
              <dd>
                <ul className="flex flex-col gap-1.5 pt-1">
                  {d.readings.map((r) => (
                    <li key={r.key} className="flex flex-wrap items-center gap-2">
                      <Chip tone={r.ok ? "ok" : "danger"}>{r.ok ? m.inside : m.outside}</Chip>
                      <span className="font-semibold">{r.label} {valueText(r.value, r.measure, lang)}</span>
                      <span className="text-sm text-muted">{fmt(m.limitLine, { limit: limitText(r, r.measure, m, lang) })}</span>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
          <div className={row}>
            <dt className={term}>{m.fieldChecks}</dt>
            <dd>
              <ul className="flex flex-col gap-1.5 pt-1">
                {d.checks.map((c) => (
                  <li key={c.key} className="flex flex-wrap items-center gap-2">
                    <Chip tone={c.ok ? "ok" : "danger"}>{c.ok ? m.yes : m.no}</Chip>
                    <span className="min-w-0 flex-1 basis-48">{c.text}</span>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
          {d.note && <div className={row}><dt className={term}>{m.fieldNote}</dt><dd className="whitespace-pre-line">{d.note}</dd></div>}
          {d.placeName && <div className={row}><dt className={term}>{m.fieldPlace}</dt><dd>{d.placeName}</dd></div>}
          <div className={row}><dt className={term}>{m.fieldBy}</dt><dd>{[d.by || m.someone, d.source === "qr" ? m.viaQr : ""].filter(Boolean).join(" · ")}</dd></div>
        </dl>
      </section>

      {isAdmin(user.role) && (
        <section aria-label={m.remove} className="card flex flex-col gap-2 p-6">
          <p className="text-sm text-muted">{m.removeHelp}</p>
          <RemoveDelivery m={m} id={d.id} />
        </section>
      )}
    </>
  );
}
