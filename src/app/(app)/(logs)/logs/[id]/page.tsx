import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Fold } from "@/components/app/fold";
import { Hero } from "@/components/app/hero";
import { formatStamp } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { logsContent } from "@/modules/logs/content-for";
import { formPoints, latestLine } from "@/modules/logs/form-points";
import { LogForm } from "@/modules/logs/log-form";
import { messages } from "@/modules/logs/messages";
import { everyLabel, formatValue, HISTORY, limitText, stateLabel, stateTone, valueText } from "@/modules/logs/rules";
import { loadPlaces, loadPoint } from "@/modules/logs/store";
import { logReadings } from "../actions";
import { ActiveButton, PointForm, RemoveReading, type KindOption } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** En mätpunkt: läget, ett nytt värde, loggen med de senaste värdena, och (för den ansvariga) inställningarna. */
export default async function PointPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("logs");
  const { lang } = await getT();
  const m = messages[lang];
  const admin = isAdmin(user.role);
  const { id } = await params;
  const { data, places } = await withUnit(user.unitId, async () => ({ data: await loadPoint(id), places: admin ? await loadPlaces() : [] }));
  if (!data) notFound();
  const { point: p, readings, action } = data;
  const content = logsContent(user.pack);
  const num = (v: number | null | undefined) => (v === null || v === undefined ? "" : formatValue(v, lang));
  const kinds: KindOption[] = content.kinds.map((k) => ({ key: k.key, name: k.name[lang], measure: k.measure, min: num(k.min), max: num(k.max), every: k.every ?? "", strict: k.strict === true }));

  return (
    <>
      <Hero eyebrow={m.title} title={p.name} summary={fmt(m.pointLine, { limit: limitText(p, p.measure, m, lang), every: everyLabel(p.every, m) })}>
        <Link href="/logs" className="btn-on-fade">{m.back}</Link>
      </Hero>

      <section aria-label={m.colStatus} className="card flex flex-col gap-2 p-6">
        <p className="flex flex-wrap items-center gap-3">
          {p.active ? <Chip tone={stateTone(p.state)}>{stateLabel(p.state, m)}</Chip> : <Chip tone="neutral">{m.inactive}</Chip>}
          <span>{latestLine(p, m, lang)}</span>
        </p>
        {p.place && <p className="text-sm text-muted">{p.place.name}</p>}
        {action && <p><Link href={`/plan#a-${action.id}`} className="font-semibold text-brand-text underline">{fmt(m.openAction, { title: action.title })}</Link></p>}
      </section>

      {p.active && canWrite(user.role) && (
        <section aria-labelledby="log-one-title" className="card flex flex-col gap-3 p-6">
          <h2 id="log-one-title" className="h2">{m.logOne}</h2>
          <div className="max-w-xl"><LogForm m={m} points={formPoints([p], content, m, lang)} action={logReadings.bind(null, p.id)} askName={false} /></div>
        </section>
      )}

      <section aria-labelledby="log-history-title" className="card flex flex-col gap-3 p-6">
        <h2 id="log-history-title" className="h2">{m.history}</h2>
        {readings.length === 0 ? (
          <p className="text-muted">{m.historyEmpty}</p>
        ) : (
          <>
            {readings.length === HISTORY && <p className="text-sm text-muted">{fmt(m.historyLead, { n: HISTORY })}</p>}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm leading-5">
                <thead>
                  <tr className="text-left text-muted">
                    <th className="py-2 pr-3 font-semibold">{m.colWhen}</th>
                    <th className="py-2 pr-3 font-semibold">{m.colValue}</th>
                    <th className="py-2 pr-3 font-semibold">{m.colStatus}</th>
                    <th className="py-2 pr-3 font-semibold">{m.colHandled}</th>
                    <th className="py-2 pr-3 font-semibold">{m.colBy}</th>
                    {admin && <th className="py-2"><span className="sr-only">{m.remove}</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {readings.map((r) => {
                    const value = valueText(r.value, r.measure, lang);
                    const when = formatStamp(r.measuredAt);
                    return (
                      <tr key={r.id} className="border-t border-line align-top">
                        <td className="py-2.5 pr-3 whitespace-nowrap">{when}</td>
                        <td className="py-2.5 pr-3 font-semibold whitespace-nowrap">{value}</td>
                        <td className="py-2.5 pr-3"><Chip tone={r.ok ? "ok" : "danger"}>{r.ok ? m.inside : m.outside}</Chip></td>
                        <td className="py-2.5 pr-3 break-words">{[r.handled, r.note].filter(Boolean).join(". ")}</td>
                        <td className="py-2.5 pr-3">{r.doneBy?.name ?? r.doneByName}{r.source === "qr" && <span className="block text-muted">{m.viaQr}</span>}</td>
                        {admin && <td className="py-0"><RemoveReading m={m} id={r.id} label={fmt(m.removeLabel, { value, when })} /></td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {admin && (
        <section className="card flex flex-col gap-3 p-6">
          <Fold summary={m.editPoint}>
            <PointForm m={m} kinds={kinds} places={places} point={{ id: p.id, name: p.name, kind: p.kind, measure: p.measure, min: num(p.min), max: num(p.max), every: p.every, placeId: p.placeId ?? "" }} />
          </Fold>
          <ActiveButton m={m} id={p.id} active={p.active} />
        </section>
      )}
    </>
  );
}
