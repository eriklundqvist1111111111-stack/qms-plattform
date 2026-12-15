import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { todayIso } from "@/core/dates";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { abuseContent } from "@/modules/abuse/content-for";
import { messages } from "@/modules/abuse/messages";
import { partText } from "@/modules/abuse/rules";
import { loadPlan } from "@/modules/abuse/store";
import { requireModule } from "@/modules/guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].printTitle };
}

/** Planen som ett dokument att skriva ut, till personalen och vårdnadshavarna. */
export default async function AbusePlanPrintPage() {
  const user = await requireModule("abuse");
  const { lang } = await getT();
  const m = messages[lang];
  const parts = abuseContent(user.pack).plan;
  const plan = await withUnit(user.unitId, () => loadPlan());
  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.title} title={m.printTitle}>
          <Link href="/abuse/plan" className="btn-on-fade">{m.planOpen}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <article aria-label={m.printTitle} className="card flex flex-col gap-6 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-1 border-b border-line pb-3">
          <h2 className="h2">{m.printTitle}</h2>
          <p>{fmt(m.printLead, { company: user.companyName, unit: user.unitName })} {plan?.adoptedAt ? fmt(m.printAdopted, { day: todayIso(plan.adoptedAt), name: plan.adoptedBy?.name ?? (plan.adoptedByName || m.someone) }) : m.printDraft}</p>
        </header>
        {parts.map((p) => (
          <section key={p.key} aria-labelledby={`print-${p.key}`} className="flex break-inside-avoid flex-col gap-2">
            <h3 id={`print-${p.key}`} className="font-semibold">{p.title[lang]}</h3>
            <p className="leading-relaxed whitespace-pre-line">{partText(plan?.content, p, lang)}</p>
          </section>
        ))}
      </article>
    </>
  );
}
