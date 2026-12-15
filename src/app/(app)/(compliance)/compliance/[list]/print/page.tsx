import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { fromIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { messages } from "@/modules/compliance/messages";
import { statusLabel } from "@/modules/compliance/rules";
import { requireModule } from "@/modules/guard";
import { MODULES } from "@/modules/registry";
import { listsFor } from "../../load";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].printOpen };
}

/** Kravlistan som ett dokument att skriva ut till en revisor eller inspektör: krav för krav, med läge och underlag. */
export default async function ListPrintPage({ params }: { params: Promise<{ list: string }> }) {
  const user = await requireModule("compliance");
  const { list: key } = await params;
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const loaded = (await listsFor(user, lang)).lists.find((l) => l.list.key === key);
  if (!loaded) notFound();
  const { list, groups, summary: s } = loaded;
  const day = (iso: string) => formatDay(fromIso(iso), now, lang);
  const moduleName = (k: string) => (k === "compliance" ? m.planModule : (MODULES.find((x) => x.key === k)?.menu.label[lang] ?? k));

  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.title} title={list.name[lang]}>
          <Link href={`/compliance/${list.key}`} className="btn-on-fade">{m.backList}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <article aria-label={list.name[lang]} className="card flex flex-col gap-5 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-1 border-b border-line pb-3">
          <h2 className="h2">{list.name[lang]}</h2>
          <p>{fmt(m.printLead, { company: user.companyName, unit: user.unitName, day: todayIso(now) })}</p>
          <p className="text-sm text-muted">{fmt(m.sourceLine, { source: list.source[lang] })}</p>
          <p className="font-semibold">{fmt(m.summary, s)}</p>
        </header>
        {groups.map((g, gi) => (
          <section key={gi} className="flex flex-col gap-3">
            <h3 className="font-semibold">{g.title[lang]}</h3>
            <ul className="flex flex-col gap-3">
              {g.rows.map((r) => (
                <li key={r.req.key} className="flex break-inside-avoid flex-col gap-1 border-b border-line pb-3 last:border-b-0">
                  <p><span className="text-muted">{r.req.ref}</span> {r.req.text[lang]}</p>
                  <p className="font-semibold">{statusLabel(r.status, m)}</p>
                  {r.evidence.map((e) => <p key={e.key} className="text-sm">{fmt(m.evidenceLine, { module: moduleName(e.module), text: e.text })}</p>)}
                  {r.own?.note && <p className="text-sm whitespace-pre-line">{fmt(m.printOwn, { note: r.own.note })}</p>}
                  {r.own && <p className="text-[13px] text-muted">{fmt(m.printBy, { name: r.own.judgedByName || m.someone, day: day(r.own.judgedAt) })}</p>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </article>
    </>
  );
}
