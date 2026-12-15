import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { todayIso } from "@/core/dates";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { crisisContent } from "@/modules/crisis/content-for";
import { messages } from "@/modules/crisis/messages";
import { NATIONAL_NUMBERS, shownRoutines } from "@/modules/crisis/rules";
import { loadCrisis } from "@/modules/crisis/store";
import { requireModule } from "@/modules/guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].printTitle };
}

/** Krisplanen som ett dokument att skriva ut och sätta upp: telefonlistan först, och sedan varje rutin. */
export default async function CrisisPrintPage() {
  const user = await requireModule("crisis");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const content = crisisContent(user.pack);
  const crisis = await withUnit(user.unitId, () => loadCrisis());
  const routines = shownRoutines(content, crisis.saved, lang);
  const phones = [...crisis.contacts.map((c) => ({ label: c.label, phone: c.phone })), ...NATIONAL_NUMBERS.map((n) => ({ label: n.label[lang], phone: n.phone }))];

  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.title} title={m.printTitle}>
          <Link href="/crisis" className="btn-on-fade">{m.back}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <article aria-label={m.printTitle} className="card flex flex-col gap-6 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-1 border-b border-line pb-3">
          <h2 className="h2">{m.printTitle}</h2>
          <p>{fmt(m.printLead, { company: user.companyName, unit: user.unitName, day: todayIso(now) })} {crisis.adoptedAt ? fmt(m.printAdopted, { day: todayIso(crisis.adoptedAt) }) : m.printNever}</p>
        </header>
        <section aria-labelledby="print-phones" className="flex flex-col gap-2">
          <h3 id="print-phones" className="font-semibold">{m.phonesTitle}</h3>
          <table className="w-full border-collapse text-sm leading-5">
            <tbody>
              {phones.map((c, i) => (
                <tr key={i} className="break-inside-avoid border-t border-line first:border-0">
                  <td className="py-1.5 pr-3">{c.label}</td>
                  <td className="py-1.5 font-semibold whitespace-nowrap">{c.phone}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        {routines.map((r) => (
          <section key={r.key} aria-labelledby={`print-${r.key}`} className="flex break-inside-avoid flex-col gap-2">
            <h3 id={`print-${r.key}`} className="font-semibold">{r.title}</h3>
            <ol className="flex list-decimal flex-col gap-1.5 pl-6 text-sm leading-relaxed">
              {r.steps.map((step, i) => <li key={i}>{step}</li>)}
            </ol>
          </section>
        ))}
      </article>
    </>
  );
}
