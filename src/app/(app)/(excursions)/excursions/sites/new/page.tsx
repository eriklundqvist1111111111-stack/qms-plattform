import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { getT } from "@/core/i18n/server";
import { excursionsContent } from "@/modules/excursions/content-for";
import { messages } from "@/modules/excursions/messages";
import { requireModule } from "@/modules/guard";
import { privacyFor } from "@/packs/privacy-for";
import { SiteForm } from "../../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].siteNew };
}

/** Ett nytt utflyktsmål, med riskerna där och hur förskolan gör. Alla som kan skriva. */
export default async function NewSitePage() {
  const user = await requireModule("excursions", { write: true });
  const { lang } = await getT();
  const m = messages[lang];
  const hazards = excursionsContent(user.pack).hazards.map((h) => ({ key: h.key, label: h.label[lang], tip: h.tip[lang] }));
  return (
    <>
      <Hero eyebrow={m.title} title={m.siteNew} summary={m.siteLead}>
        <Link href="/excursions" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <div className="max-w-xl"><SiteForm m={m} site={null} hazards={hazards} privacy={privacyFor(user.pack, lang)} /></div>
    </>
  );
}
