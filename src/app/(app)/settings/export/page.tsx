import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Hero } from "@/components/app/hero";
import { requireUser } from "@/core/auth";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { adminUnits } from "@/modules/export-units";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.exportAll.title };
}

/** Hämta ut allt (docs/kunder.md): förklaringen och knappen. Bara den ansvariga, också i ett pausat företag. */
export default async function ExportAllPage() {
  const user = await requireUser({ admin: true, pausedToo: true });
  if (user.isDemo) redirect("/settings");
  const { m } = await getT();
  const x = m.exportAll;
  const units = await adminUnits(user.accountId, user.companyId);
  const names = units.map((u) => u.name).join(", ");
  return (
    <>
      <Hero eyebrow={user.companyName} title={x.title} summary={x.lead}>
        {!user.paused && <Link href="/settings" className="btn-on-fade">{x.back}</Link>}
      </Hero>
      <section aria-labelledby="export-what" className="card flex flex-col gap-3 p-6">
        <h2 id="export-what" className="h2">{x.whatTitle}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {[x.what1, x.what2, x.what3, x.what4].map((t) => <li key={t}>{t}</li>)}
        </ul>
        <h2 className="h2">{x.notTitle}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {[x.not1, x.not2].map((t) => <li key={t}>{t}</li>)}
        </ul>
      </section>
      <section aria-labelledby="export-get" className="card flex flex-col items-start gap-3 p-6">
        <h2 id="export-get" className="h2">{x.download}</h2>
        <p>{units.length === 1 ? fmt(x.unitsOne, { units: names }) : fmt(x.unitsMany, { n: units.length, units: names })}</p>
        <p className="max-w-[65ch] text-muted">{x.careful} {x.logged}</p>
        {/* En vanlig länk: filen ska laddas ner, inte öppnas som en sida. */}
        <a href="/settings/export/download" className="btn-primary">{x.download}</a>
        <p className="text-sm text-muted">{x.wait}</p>
      </section>
    </>
  );
}
