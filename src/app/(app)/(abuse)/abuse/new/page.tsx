import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/abuse/messages";
import { CaseReportForm } from "@/modules/abuse/report-form";
import { loadPlaces } from "@/modules/abuse/store";
import { requireModule } from "@/modules/guard";
import { privacyFor } from "@/packs/privacy-for";
import { reportCase } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].reportTitle };
}

/** Rapportera i appen när ett barn kan ha blivit kränkt. Alla som kan skriva. */
export default async function NewCasePage() {
  const user = await requireModule("abuse", { write: true });
  const { lang } = await getT();
  const m = messages[lang];
  const places = await withUnit(user.unitId, () => loadPlaces());
  return (
    <>
      <Hero eyebrow={m.title} title={m.reportTitle} summary={m.reportLead}>
        <Link href="/abuse" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <div className="max-w-xl"><CaseReportForm m={m} privacy={privacyFor(user.pack, lang)} places={places} action={reportCase} /></div>
    </>
  );
}
