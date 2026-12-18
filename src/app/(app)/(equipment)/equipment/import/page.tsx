import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { getT } from "@/core/i18n/server";
import { messages } from "@/modules/equipment/messages";
import { requireModule } from "@/modules/guard";
import { ImportForm } from "./form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].imTitle };
}

/** Läs in historik från Excel: det som redan är gjort, t.ex. från ett tidigare system (docs/utrustning.md). Bara den ansvariga. */
export default async function EquipmentImportPage() {
  const user = await requireModule("equipment", { admin: true });
  const m = messages[user.lang];
  return (
    <>
      <Hero eyebrow={m.title} title={m.imTitle} summary={m.imLead}>
        <Link href="/equipment" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <div className="flex flex-wrap items-start gap-6">
        <section className="card min-w-0 flex-[999_1_480px] p-6">
          <ImportForm m={m} />
        </section>
        <section aria-labelledby="import-how" className="bg-soft-card flex min-w-0 flex-[1_1_300px] flex-col gap-3 rounded-2xl p-6">
          <h2 id="import-how" className="h2 text-brand-deep">{m.imHowTitle}</h2>
          <p className="text-sm">{m.imHowLead}</p>
          <p className="text-sm font-semibold">{m.imHowRequired}</p>
          <p className="text-sm">{m.imHowOptional}</p>
          <p className="text-sm text-muted">{m.imHowDefaults}</p>
          <p className="text-sm text-muted">{m.imHowDates}</p>
          <p className="text-sm text-muted">{m.imHowNew}</p>
          <a href="/equipment/import/template" className="btn-secondary self-start">{m.imTemplate}</a>
        </section>
      </div>
    </>
  );
}
