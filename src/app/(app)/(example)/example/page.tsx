import type { Metadata } from "next";
import { Hero } from "@/components/app/hero";
import { getT } from "@/core/i18n/server";
import { messages } from "@/modules/example/messages";
import { requireModule } from "@/modules/guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Exempelmodulens enda sida. Finns bara när modulen är påslagen (requireModule). */
export default async function ExamplePage() {
  await requireModule("example");
  const t = messages[(await getT()).lang];
  return (
    <>
      <Hero title={t.title} summary={t.lead} />
      <section className="card flex max-w-[70ch] flex-col gap-3 p-6">
        <h2 className="h2">{t.howTitle}</h2>
        <p>{t.how}</p>
        <p className="text-muted">{t.next}</p>
      </section>
    </>
  );
}
