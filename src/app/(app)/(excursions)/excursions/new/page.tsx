import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { excursionsContent } from "@/modules/excursions/content-for";
import { messages } from "@/modules/excursions/messages";
import { departView } from "@/modules/excursions/store";
import { requireModule } from "@/modules/guard";
import { AppDepart } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].newTitle };
}

/** Före avfärd, i appen: vart gruppen ska, hur många, och kontrollen. Alla som kan skriva. */
export default async function NewExcursionPage() {
  const user = await requireModule("excursions", { write: true });
  const { lang } = await getT();
  const m = messages[lang];
  const view = await withUnit(user.unitId, () => departView(excursionsContent(user.pack), lang));
  return (
    <>
      <Hero eyebrow={m.title} title={m.newTitle} summary={m.newLead}>
        <Link href="/excursions" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <div className="max-w-xl"><AppDepart m={m} lang={lang} sites={view.sites} checks={view.checks} /></div>
    </>
  );
}
