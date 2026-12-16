import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { todayIso } from "@/core/dates";
import { getT } from "@/core/i18n/server";
import { defaultPeriod } from "@/modules/compliance/folder";
import { messages } from "@/modules/compliance/messages";
import { requireModule } from "@/modules/guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].folder };
}

/** Revisionsmappen: välj en period och ladda ner allt som en mapp. Bara den ansvariga. */
export default async function FolderPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireModule("compliance", { admin: true, pausedToo: true });
  const { lang } = await getT();
  const m = messages[lang];
  const today = todayIso();
  const period = defaultPeriod(today);
  const bad = (await searchParams).error === "period";

  return (
    <>
      <Hero eyebrow={m.title} title={m.folder} summary={m.folderLead}>
        <Link href="/compliance" className="btn-on-fade">{m.back}</Link>
      </Hero>

      <section aria-labelledby="folder-what-title" className="card flex flex-col gap-3 p-6">
        <h2 id="folder-what-title" className="h2">{m.folderWhat}</h2>
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          {[m.folderLists, m.folderRegisters, m.folderEvents, m.folderPlan, m.folderLog].map((text) => <li key={text}>{text}</li>)}
        </ul>
        <p className="text-sm text-muted">{m.folderOnly}</p>
      </section>

      <section aria-labelledby="folder-get-title" className="card flex flex-col gap-3 p-6">
        <h2 id="folder-get-title" className="h2">{m.download}</h2>
        {/* Ett vanligt formulär som hämtar filen: perioden står i adressen, och kontrolleras på servern. */}
        <form method="get" action="/compliance/folder/download" className="flex flex-col gap-3">
          <div className="grid max-w-md gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="folder-from" className="label">{m.from}</label>
              <input id="folder-from" name="from" type="date" defaultValue={period.from} max={today} required className="field" />
            </div>
            <div>
              <label htmlFor="folder-to" className="label">{m.to}</label>
              <input id="folder-to" name="to" type="date" defaultValue={period.to} max={today} required className="field" />
            </div>
          </div>
          {bad && <p role="alert" className="font-semibold text-danger">{m.errPeriod}</p>}
          <button type="submit" className="btn-primary self-start">{m.download}</button>
        </form>
      </section>
    </>
  );
}
