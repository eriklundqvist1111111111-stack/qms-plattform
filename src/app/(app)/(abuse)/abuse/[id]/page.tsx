import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/abuse/messages";
import { mustInvestigate, stageLabel } from "@/modules/abuse/rules";
import { loadCase } from "@/modules/abuse/store";
import { requireModule } from "@/modules/guard";
import { privacyFor } from "@/packs/privacy-for";
import { EscalateButton, FollowUpForm, HandleForm, InvestigateForm, PrincipalForm, RemoveCase } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/**
 * Ett ärende: vad som har hänt, och nästa steg. Bara den ansvariga. Sidan går att skriva ut: barnens namn
 * fylls i med penna, och pappret förvaras inlåst på förskolan.
 */
export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("abuse", { admin: true });
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const c = await withUnit(user.unitId, async () => loadCase(String((await params).id).slice(0, 40), now));
  if (!c) notFound();
  const privacy = privacyFor(user.pack, lang);
  const day = (d: Date) => formatDay(d, now, lang);
  const must = mustInvestigate(c);
  const block = "card flex flex-col gap-3 p-6 print:border-0 print:p-0 print:shadow-none";

  return (
    <>
      <Hero eyebrow={m.title} title={fmt(m.caseNo, { n: c.number })} summary={[fmt(m.caseLine, { day: day(c.createdAt), name: c.reporter || m.someone }), c.source === "qr" ? `${m.viaQr}.` : "", c.placeName].filter(Boolean).join(" ")}>
        <Link href="/abuse" className="btn-on-fade">{m.back}</Link>
        <PrintButton label={m.print} />
      </Hero>

      <section aria-labelledby="case-what-title" className={block}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="case-what-title" className="h2">{m.whatHappened}</h2>
          <Chip tone={c.stage === "closed" ? "ok" : c.late ? "danger" : "brand"}>{stageLabel(c.stage, m)}</Chip>
          {c.late && <Chip tone="danger">{m.late}</Chip>}
        </div>
        <p className="leading-relaxed whitespace-pre-line">{c.text}</p>
        {must && <p className="text-sm font-semibold">{[m.must, c.serious ? m.mustSerious : "", c.byStaff ? m.mustStaff : ""].filter(Boolean).join(" · ")}</p>}
        {c.due && c.stage !== "closed" && <p className="text-sm text-muted">{fmt(c.late ? m.dueLate : m.dueLine, { day: day(c.due) })}</p>}
      </section>

      {c.stage === "handle" && (
        <section aria-labelledby="case-handle-title" className="no-print card flex flex-col gap-3 p-6">
          <h2 id="case-handle-title" className="h2">{m.handleTitle}</h2>
          <p className="text-muted">{m.handleLead}</p>
          <div className="max-w-xl"><HandleForm m={m} id={c.id} privacy={privacy} /></div>
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <p className="text-sm text-muted">{m.escalateHelp}</p>
            <EscalateButton m={m} id={c.id} />
          </div>
        </section>
      )}

      {c.stage === "principal" && (
        <section aria-labelledby="case-principal-title" className="no-print card flex flex-col gap-3 p-6">
          <h2 id="case-principal-title" className="h2">{m.principalTitle}</h2>
          <p className="text-muted">{m.principalLead}</p>
          <PrincipalForm m={m} id={c.id} today={todayIso(now)} />
        </section>
      )}

      {c.principalAt && <p className="font-semibold">{fmt(m.principalDone, { day: day(c.principalAt) })}</p>}

      {c.stage === "investigate" && (
        <section aria-labelledby="case-investigate-title" className="no-print card flex flex-col gap-3 p-6">
          <h2 id="case-investigate-title" className="h2">{m.investigateTitle}</h2>
          <p className="text-muted">{m.investigateLead}</p>
          <div className="max-w-2xl"><InvestigateForm m={m} id={c.id} privacy={privacy} saved={{ investigation: c.investigation, found: c.found, measures: c.measures }} /></div>
        </section>
      )}

      {c.investigatedAt && (
        <section aria-labelledby="case-investigated-title" className={block}>
          <h2 id="case-investigated-title" className="h2">{fmt(m.investigatedDone, { day: day(c.investigatedAt) })}</h2>
          <p className="leading-relaxed whitespace-pre-line">{c.investigation}</p>
          <p className="font-semibold">{c.found === "yes" ? m.foundLine : m.notFoundLine}</p>
          {c.measures && <p className="leading-relaxed whitespace-pre-line">{c.measures}</p>}
          {c.actions.length > 0 && (
            <div className="no-print flex flex-col gap-1">
              <p className="text-sm text-muted">{fmt(m.actionsFrom, { n: c.actions.length })}</p>
              <ul className="flex flex-col">
                {c.actions.map((a) => <li key={a.id}><Link href={`/plan#a-${a.id}`} className="flex min-h-12 items-center text-sm font-semibold text-brand-text underline">{a.title}</Link></li>)}
              </ul>
            </div>
          )}
        </section>
      )}

      {c.stage === "followup" && (
        <section aria-labelledby="case-follow-title" className="no-print card flex flex-col gap-3 p-6">
          <h2 id="case-follow-title" className="h2">{m.followTitle}</h2>
          <p className="text-muted">{m.followLead}</p>
          <div className="max-w-xl"><FollowUpForm m={m} id={c.id} privacy={privacy} /></div>
        </section>
      )}

      {c.closedAt && (
        <section aria-labelledby="case-closed-title" className={block}>
          <h2 id="case-closed-title" className="h2">{fmt(m.closedLine, { day: day(c.closedAt), name: c.closer || m.someone })}</h2>
          {(c.handled || c.followUp) && <p className="leading-relaxed whitespace-pre-line">{c.handled || c.followUp}</p>}
        </section>
      )}

      {/* Bara på pappret: rader för barnens namn, som aldrig skrivs i appen. */}
      <section aria-hidden="true" className="hidden flex-col gap-4 pt-6 print:flex">
        <p className="font-semibold">{m.printNames}</p>
        {["A", "B", "C"].map((letter) => <p key={letter} className="border-b border-line pb-6">{fmt(m.printChild, { letter })}</p>)}
      </section>

      <section aria-label={m.remove} className="no-print card flex flex-col gap-2 p-6">
        <p className="text-sm text-muted">{m.removeHelp}</p>
        <RemoveCase m={m} id={c.id} />
      </section>
    </>
  );
}
