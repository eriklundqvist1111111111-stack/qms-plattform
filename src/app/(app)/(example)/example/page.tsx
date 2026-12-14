import type { Metadata } from "next";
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="h1">{t.title}</h1>
        <p className="max-w-[62ch] text-muted">{t.lead}</p>
      </div>
      <section className="card flex max-w-[70ch] flex-col gap-3 p-6">
        <h2 className="h2">{t.howTitle}</h2>
        <p>{t.how}</p>
        <p className="text-muted">{t.next}</p>
      </section>
    </div>
  );
}
