import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Hero } from "@/components/app/hero";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { excursionsContent } from "@/modules/excursions/content-for";
import { messages } from "@/modules/excursions/messages";
import { loadSite } from "@/modules/excursions/store";
import { requireModule } from "@/modules/guard";
import { privacyFor } from "@/packs/privacy-for";
import { RemoveSite, SiteForm } from "../../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].sitesTitle };
}

/** Ett utflyktsmål: riskerna där och hur förskolan gör. Alla som kan skriva ändrar, den ansvariga tar bort. */
export default async function SitePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("excursions", { write: true });
  const { lang } = await getT();
  const m = messages[lang];
  const site = await withUnit(user.unitId, async () => loadSite(String((await params).id).slice(0, 40)));
  if (!site) notFound();
  const hazards = excursionsContent(user.pack).hazards.map((h) => ({ key: h.key, label: h.label[lang], tip: h.tip[lang] }));
  return (
    <>
      <Hero eyebrow={m.title} title={fmt(m.siteEdit, { name: site.name })} summary={m.siteLead}>
        <Link href="/excursions" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <div className="max-w-xl"><SiteForm m={m} site={site} hazards={hazards} privacy={privacyFor(user.pack, lang)} /></div>
      {isAdmin(user.role) && (
        <section aria-label={m.siteRemove} className="card flex flex-col gap-2 p-6">
          <RemoveSite m={m} id={site.id} />
        </section>
      )}
    </>
  );
}
