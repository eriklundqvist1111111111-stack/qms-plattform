import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso, toIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { fireContent } from "@/modules/fire/content-for";
import { messages } from "@/modules/fire/messages";
import { drillSourceKey, dueStatus, duration } from "@/modules/fire/rules";
import { loadFire, warnDaysFor } from "@/modules/fire/store";
import { requireModule } from "@/modules/guard";
import { DrillForm } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].drillsTitle };
}

/** Utrymningsövningarna: de som är hållna, och formuläret för en ny. */
export default async function DrillsPage() {
  const user = await requireModule("fire");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const today = todayIso(now);
  const points = fireContent(user.pack).drill;
  const { data, warnDays } = await withUnit(user.unitId, async () => ({ data: await loadFire(), warnDays: await warnDaysFor(user.unitId) }));
  const day = (d: Date) => formatDay(fromIso(toIso(d)), now, lang);
  const last = data.drills[0];
  const late = last ? dueStatus(toIso(last.nextAt), today, warnDays).kind === "late" : false;
  return (
    <>
      <Hero eyebrow={m.title} title={m.drillsTitle} summary={last ? fmt(late ? m.drillLastLate : m.drillLast, { day: day(last.heldAt), next: day(last.nextAt) }) : m.drillsNone}>
        <Link href="/fire" className="btn-on-fade">{m.back}</Link>
      </Hero>

      {canWrite(user.role) && (
        <section className="card p-6">
          <details open={data.drills.length === 0}>
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {m.newDrill}</summary>
            <DrillForm m={m} checks={points.map((p) => ({ key: p.key, label: p.label[lang] }))} today={today} />
          </details>
        </section>
      )}

      <section aria-labelledby="fire-done-title" className="card flex flex-col gap-3 p-6">
        <h2 id="fire-done-title" className="h2">{m.drillsDone}</h2>
        {data.drills.length === 0 ? (
          <p className="text-muted">{m.drillsNone}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {data.drills.map((d) => {
              const action = data.actionBySource.get(drillSourceKey(d.id));
              return (
                <li key={d.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <b className="font-semibold">{day(d.heldAt)}</b>
                    <span className="text-sm text-muted">{d.seconds === null ? fmt(m.drillLineNoTime, { people: d.people }) : fmt(m.drillLine, { people: d.people, time: duration(d.seconds, m) })}{d.scenario ? ` · ${d.scenario}` : ""}</span>
                  </div>
                  <ul className="flex flex-col gap-1 text-sm">
                    {points.map((p) => {
                      const ok = d.checks.includes(p.key);
                      return (
                        <li key={p.key} className="flex flex-wrap items-center gap-2">
                          <Chip tone={ok ? "ok" : "warn"}>{ok ? m.worked : m.notWorked}</Chip>
                          <span className="min-w-0 flex-1 basis-48">{p.label[lang]}</span>
                        </li>
                      );
                    })}
                  </ul>
                  {d.wentWell && <p className="text-sm"><b className="font-semibold">{m.wentWellLabel}:</b> {d.wentWell}</p>}
                  {d.improve && <p className="text-sm"><b className="font-semibold">{m.improveLabel}:</b> {d.improve}</p>}
                  {action && <Link href={`/plan#a-${action.id}`} className="self-start text-sm font-semibold text-brand-text underline">{fmt(m.becameAction, { title: action.title })}</Link>}
                  <p className="text-[13px] text-muted">{fmt(m.drillBy, { name: d.doneByName || m.someone })} {fmt(m.drillNext, { day: day(d.nextAt) })}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
