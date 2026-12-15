import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Fold } from "@/components/app/fold";
import { Hero } from "@/components/app/hero";
import { fromIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { ALLERGENS, allergenText } from "@/modules/allergens/list";
import { messages } from "@/modules/allergens/messages";
import { byHeading, stateLabel, stateTone } from "@/modules/allergens/rules";
import { loadAllergens } from "@/modules/allergens/store";
import { requireModule } from "@/modules/guard";
import { DishForm, ReviewButton } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Allergenlistan: rätterna med sina allergener, kontrollen av hela listan, och utskrifterna till gästerna och köket. */
export default async function AllergensPage() {
  const user = await requireModule("allergens");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const { dishes, state, reviewedByName } = await withUnit(user.unitId, () => loadAllergens());
  const write = canWrite(user.role);
  const day = (iso: string) => formatDay(fromIso(iso), now, lang);
  const n = dishes.length;
  const summary =
    state.kind === "empty" ? m.summaryEmpty
    : state.kind === "never" ? fmt(m.summaryNever, { n })
    : state.kind === "changed" ? fmt(m.summaryChanged, { n, day: day(state.nextAt!) })
    : state.kind === "old" ? fmt(m.summaryOld, { n, day: day(state.reviewedAt!) })
    : fmt(m.summaryOk, { n, day: day(state.reviewedAt!), next: day(state.nextAt!) });
  const options = ALLERGENS.map((a) => ({ key: a.key, name: a.name[lang], detail: a.detail?.[lang] ?? "" }));
  const headings = [...new Set(dishes.map((d) => d.heading).filter(Boolean))];

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={summary}>
        {n > 0 && <Link href="/allergens/print" className="btn-on-fade">{m.printOpen}</Link>}
        {n > 0 && <Link href="/allergens/card" className="btn-on-fade">{m.cardOpen}</Link>}
      </Hero>
      <p className="text-muted">{m.lead}</p>

      {n > 0 && (
        <section aria-labelledby="allergens-review-title" className="card flex flex-col gap-3 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="allergens-review-title" className="h2">{m.reviewTitle}</h2>
            <Chip tone={stateTone(state)}>{stateLabel(state.kind, m)}</Chip>
          </div>
          {state.reviewedAt && <p>{fmt(m.reviewBy, { day: day(state.reviewedAt), name: reviewedByName || m.someone })}</p>}
          {write && <p className="text-sm text-muted">{m.reviewHelp}</p>}
          {write && <ReviewButton m={m} />}
        </section>
      )}

      {write && (
        <section className="card p-6">
          <Fold summary={`+ ${m.newDish}`} startOpen={n === 0}>
            <DishForm m={m} options={options} headings={headings} />
          </Fold>
        </section>
      )}

      <section aria-labelledby="allergens-list-title" className="card flex flex-col gap-4 p-6">
        <h2 id="allergens-list-title" className="h2">{m.listTitle}</h2>
        {n === 0 ? (
          <p className="text-muted">{write ? m.empty : m.emptyReader}</p>
        ) : (
          byHeading(dishes).map((g) => (
            <div key={g.heading} className="flex flex-col gap-1">
              <h3 className="font-semibold text-muted">{g.heading || m.noHeading}</h3>
              <ul className="flex flex-col divide-y divide-line">
                {g.dishes.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                    <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
                      <b className="font-semibold break-words">{d.name}</b>
                      <span className="text-sm">{allergenText(d.allergens, lang, m)}</span>
                      {d.guestNote && <span className="text-sm text-muted">{d.guestNote}</span>}
                    </div>
                    {write && <Link href={`/allergens/${d.id}`} aria-label={fmt(m.changeLabel, { name: d.name })} className="flex min-h-12 items-center text-sm font-semibold text-brand-text underline">{m.change}</Link>}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </>
  );
}
