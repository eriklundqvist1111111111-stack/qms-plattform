import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { getT } from "@/core/i18n/server";
import { messages } from "@/modules/documents/messages";
import { requireModule } from "@/modules/guard";
import { ImportForm } from "./form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].importTitle };
}

/** Läs in en lista över dokument från Excel (docs/excel.md). Bara den ansvariga. */
export default async function ImportPage() {
  const user = await requireModule("documents", { admin: true });
  const m = messages[user.lang];
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.importTitle} summary={m.importLead}>
        <Link href="/documents" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <div className="flex flex-wrap items-start gap-6">
        <section className="card min-w-0 flex-[999_1_480px] p-6">
          <ImportForm m={m} />
        </section>
        <section aria-labelledby="import-how" className="bg-soft-card flex min-w-0 flex-[1_1_300px] flex-col gap-3 rounded-2xl p-6">
          <h2 id="import-how" className="h2 text-brand-deep">{m.importColumnsTitle}</h2>
          <p className="text-sm">{m.importColumnsLead}</p>
          <p className="text-sm font-semibold">{m.importRequired}</p>
          <p className="text-sm">{m.importOptional}</p>
          <p className="text-sm text-muted">{m.importDefaults}</p>
          <p className="text-sm text-muted">{m.importFilesStay}</p>
          <a href="/documents/import/template" className="btn-secondary self-start">{m.importTemplate}</a>
        </section>
      </div>
    </>
  );
}
