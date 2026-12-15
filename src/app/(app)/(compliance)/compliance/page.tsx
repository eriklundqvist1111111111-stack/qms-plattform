import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { messages } from "@/modules/compliance/messages";
import { summarize } from "@/modules/compliance/rules";
import { requireModule } from "@/modules/guard";
import { listsFor } from "./load";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Kravlistorna: en per lag eller standard, med hur många krav som är i ordning. */
export default async function CompliancePage() {
  const user = await requireModule("compliance");
  const { lang } = await getT();
  const m = messages[lang];
  const lists = await listsFor(user, lang);
  const all = summarize(lists.flatMap((l) => l.rows.map((r) => r.status)));

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={fmt(m.summary, all)} />
      <p className="text-muted">{m.lead}</p>
      <section aria-labelledby="compliance-lists-title" className="flex flex-col gap-4">
        <h2 id="compliance-lists-title" className="sr-only">{m.lists}</h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {lists.map(({ list, summary: s }) => (
            <li key={list.key} className="card flex min-w-0 flex-col gap-3 p-6">
              <h3 className="h2">{list.name[lang]}</h3>
              <p className="text-sm text-muted">{list.short[lang]}</p>
              <p className="font-semibold">{fmt(m.listSummary, { ok: s.ok, total: s.total })}</p>
              <p className="flex flex-wrap gap-2">
                {s.missing > 0 && <Chip tone="danger">{fmt(m.countMissing, { n: s.missing })}</Chip>}
                {s.review > 0 && <Chip tone="warn">{fmt(m.countReview, { n: s.review })}</Chip>}
                {s.none > 0 && <Chip tone="neutral">{fmt(m.countNone, { n: s.none })}</Chip>}
                {s.missing + s.review + s.none === 0 && <Chip tone="ok">{m.allOk}</Chip>}
              </p>
              <div className="mt-auto pt-1"><Link href={`/compliance/${list.key}`} className="btn-secondary">{m.openList}</Link></div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
