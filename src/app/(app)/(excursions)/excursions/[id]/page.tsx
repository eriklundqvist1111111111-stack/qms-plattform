import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/excursions/messages";
import { perAdult, whenText } from "@/modules/excursions/rules";
import { loadExcursion } from "@/modules/excursions/store";
import { requireModule } from "@/modules/guard";
import { privacyFor } from "@/packs/privacy-for";
import { AppReturn, RemoveExcursion } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** En utflykt: vad som bockades av före avfärd, och räkningen av barnen vid hemkomst. */
export default async function ExcursionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("excursions");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const e = await withUnit(user.unitId, async () => loadExcursion(String((await params).id).slice(0, 40), now));
  if (!e) notFound();
  const all = e.returnedChildren === e.children;

  return (
    <>
      <Hero eyebrow={m.title} title={fmt(m.exTitle, { site: e.siteName })} summary={`${fmt(m.startedLine, { time: whenText(e.startedAt, now, lang), children: e.children, adults: e.adults })} ${fmt(m.ratio, { n: perAdult(e.children, e.adults, lang) })}`}>
        <Link href="/excursions" className="btn-on-fade">{m.back}</Link>
      </Hero>

      {!e.returnedAt && (
        <section aria-labelledby="ex-return-title" className="card flex flex-col gap-3 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="ex-return-title" className="h2">{m.returnTitle}</h2>
            <Chip tone={e.overdue ? "danger" : "brand"}>{e.overdue ? m.overdue : m.ongoing}</Chip>
          </div>
          {canWrite(user.role) && (
            <>
              <p className="text-muted">{m.returnLead}</p>
              <div className="max-w-xl"><AppReturn m={m} id={e.id} group={e.children} privacy={privacyFor(user.pack, lang)} /></div>
            </>
          )}
        </section>
      )}

      {e.returnedAt && (
        <section aria-labelledby="ex-back-title" className="card flex flex-col gap-3 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="ex-back-title" className="h2">{m.backTitle}</h2>
            <Chip tone={all ? "ok" : "warn"}>{all ? m.countOk : fmt(m.countDiff, { returned: e.returnedChildren ?? 0, children: e.children })}</Chip>
          </div>
          <p>{fmt(m.backLine, { time: whenText(e.returnedAt, now, lang), returned: e.returnedChildren ?? 0, children: e.children })} {e.returnedByName ? fmt(m.backBy, { name: e.returnedByName }) : ""}</p>
          {e.note && (
            <div>
              <p className="font-semibold">{m.noteTitle}</p>
              <p className="leading-relaxed whitespace-pre-line">{e.note}</p>
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="ex-checked-title" className="card flex flex-col gap-3 p-6">
        <h2 id="ex-checked-title" className="h2">{m.checksDone}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-6 leading-relaxed">
          {e.checks.map((c) => <li key={c}>{c}</li>)}
        </ul>
        <p className="text-sm text-muted">{fmt(m.leaderLine, { name: e.leaderShown || m.someone })}</p>
      </section>

      {isAdmin(user.role) && (
        <section aria-label={m.remove} className="card flex flex-col gap-2 p-6">
          <RemoveExcursion m={m} id={e.id} />
        </section>
      )}
    </>
  );
}
