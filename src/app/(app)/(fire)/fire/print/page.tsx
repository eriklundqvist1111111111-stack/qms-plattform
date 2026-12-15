import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { fromIso, toIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { fireContent } from "@/modules/fire/content-for";
import { messages } from "@/modules/fire/messages";
import { duration, filled, trainingDue } from "@/modules/fire/rules";
import { loadFire } from "@/modules/fire/store";
import { requireModule } from "@/modules/guard";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].printTitle };
}

/** Det systematiska brandskyddsarbetet som ett dokument att skriva ut: så har vi det, och övningarna. */
export default async function FirePrintPage() {
  const user = await requireModule("fire");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const points = fireContent(user.pack).drill;
  const data = await withUnit(user.unitId, loadFire);
  const info = data.info;
  const done = filled(info);
  const day = (iso: string) => formatDay(fromIso(iso), now, lang);
  const ownerLine = info?.owner === "own" ? m.ownerLineOwn : info?.owner === "landlord" ? m.ownerLineLandlord : info?.owner === "shared" ? m.ownerLineShared : m.none;
  const parts: [string, string][] = [
    [m.secResponsibility, done.responsibility && info ? [ownerLine, info.ownerNote, info.landlord ? fmt(m.landlordLine, { name: info.landlord }) : "", info.leadName ? fmt(m.leadLine, { name: info.leadName }) : ""].filter(Boolean).join("\n") : m.none],
    [m.secEquipment, done.equipment ? info!.equipment : m.none],
    [m.secAssembly, done.assembly ? info!.assembly : m.none],
    [m.secRules, done.rules ? info!.rules : m.none],
    [m.secTraining, info?.trainingAt ? [fmt(m.trainingLine, { day: day(toIso(info.trainingAt)), next: day(trainingDue(toIso(info.trainingAt))) }), info.trainingNote].filter(Boolean).join("\n") : m.none],
  ];
  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.title} title={m.printTitle}>
          <Link href="/fire" className="btn-on-fade">{m.back}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <article aria-label={m.printTitle} className="card flex flex-col gap-5 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-1 border-b border-line pb-3">
          <h2 className="h2">{m.printTitle}</h2>
          <p>{fmt(m.printLead, { company: user.companyName, unit: user.unitName, day: todayIso(now) })}</p>
        </header>
        {parts.map(([title, text]) => (
          <section key={title} className="flex break-inside-avoid flex-col gap-1.5">
            <h3 className="font-semibold">{title}</h3>
            <p className="leading-relaxed whitespace-pre-line">{text}</p>
          </section>
        ))}
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">{m.drillsTitle}</h3>
          {data.drills.length === 0 ? (
            <p>{m.drillsNone}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {data.drills.slice(0, 5).map((d) => (
                <li key={d.id} className="flex break-inside-avoid flex-col gap-0.5">
                  <p className="font-semibold">{day(toIso(d.heldAt))} · {d.seconds === null ? fmt(m.drillLineNoTime, { people: d.people }) : fmt(m.drillLine, { people: d.people, time: duration(d.seconds, m) })}</p>
                  {d.scenario && <p>{d.scenario}</p>}
                  <p>{m.worked}: {points.filter((p) => d.checks.includes(p.key)).map((p) => p.label[lang]).join("; ") || "–"}</p>
                  {points.some((p) => !d.checks.includes(p.key)) && <p>{m.notWorked}: {points.filter((p) => !d.checks.includes(p.key)).map((p) => p.label[lang]).join("; ")}</p>}
                  {d.wentWell && <p>{m.wentWellLabel}: {d.wentWell}</p>}
                  {d.improve && <p>{m.improveLabel}: {d.improve}</p>}
                  <p>{fmt(m.drillNext, { day: day(toIso(d.nextAt)) })}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </article>
    </>
  );
}
