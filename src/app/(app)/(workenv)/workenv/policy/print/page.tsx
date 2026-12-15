import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { prisma } from "@/core/db";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { workEnvContent } from "@/modules/workenv/content-for";
import { messages } from "@/modules/workenv/messages";
import { partText } from "@/modules/workenv/rules";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].policyPrintTitle };
}

/** Policyn som ett dokument att skriva ut eller spara som PDF. Ett utkast skrivs ut som utkast. */
export default async function PolicyPrintPage() {
  const user = await requireModule("workenv");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const parts = workEnvContent(user.pack).policy;
  const policy = await withUnit(user.unitId, () => prisma.workPolicy.findFirst());
  const who = { company: user.companyName, unit: user.unitName };
  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.title} title={m.policyPrintTitle}>
          <Link href="/workenv/policy" className="btn-on-fade">{m.back}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <article aria-label={m.policyPrintTitle} className="card flex flex-col gap-5 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-1 border-b border-line pb-3">
          <h2 className="h2">{m.policyPrintTitle}</h2>
          <p>{policy?.adoptedAt ? fmt(m.policyPrintAdopted, { ...who, day: formatDay(policy.adoptedAt, now, lang), name: policy.adoptedByName || m.someone }) : fmt(m.policyPrintDraft, who)}</p>
        </header>
        {parts.map((p) => (
          <section key={p.key} className="flex break-inside-avoid flex-col gap-1.5">
            <h3 className="font-semibold">{p.title[lang]}</h3>
            <p className="leading-relaxed whitespace-pre-line">{partText(policy?.content, p, lang)}</p>
          </section>
        ))}
      </article>
    </>
  );
}
