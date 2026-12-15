import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { todayIso } from "@/core/dates";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { ALLERGENS } from "@/modules/allergens/list";
import { messages } from "@/modules/allergens/messages";
import { loadAllergens } from "@/modules/allergens/store";
import { requireModule } from "@/modules/guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].cardTitle };
}

/**
 * Kortet till köket: en tabell med alla rätter och alla 14 allergener, att sätta upp vid passet. Ett Ja står
 * i ord, inte bara som ett kryss, så att det går att läsa också på en svartvit utskrift.
 */
export default async function AllergenCardPage() {
  const user = await requireModule("allergens");
  const { lang } = await getT();
  const m = messages[lang];
  const { dishes } = await withUnit(user.unitId, () => loadAllergens());
  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.title} title={m.cardOpen} summary={m.cardAsk}>
          <Link href="/allergens" className="btn-on-fade">{m.back}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <article aria-label={m.cardTitle} className="card flex flex-col gap-4 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-muted">{user.companyName} · {fmt(m.printDay, { day: todayIso() })}</p>
          <h2 className="h2">{m.cardAsk}</h2>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px] leading-4">
            <thead>
              <tr>
                <th className="border border-line px-2 py-2 text-left font-semibold">{m.cardDish}</th>
                {ALLERGENS.map((a) => <th key={a.key} scope="col" title={a.name[lang]} className="border border-line px-1 py-2 text-center font-semibold">{a.short[lang]}</th>)}
              </tr>
            </thead>
            <tbody>
              {dishes.map((d) => (
                <tr key={d.id} className="break-inside-avoid">
                  <th scope="row" className="border border-line px-2 py-2 text-left font-semibold">{d.name}</th>
                  {ALLERGENS.map((a) => <td key={a.key} className="border border-line px-1 py-2 text-center font-bold">{d.allergens.includes(a.key) ? m.cardYes : ""}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </>
  );
}
