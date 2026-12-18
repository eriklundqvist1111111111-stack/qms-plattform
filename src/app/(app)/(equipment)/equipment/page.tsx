import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Fold } from "@/components/app/fold";
import { Hero } from "@/components/app/hero";
import { daysBetween, fromIso, toIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/equipment/messages";
import { countLinked, dueCounts } from "@/modules/equipment/rules";
import { loadChoices, loadEquipment, warnDaysFor } from "@/modules/equipment/store";
import { requireModule } from "@/modules/guard";
import { linkedTo } from "@/modules/hook-registry";
import { EquipmentForm } from "./parts";
import { StatusChip, statusLine } from "@/modules/equipment/status";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Utrustningen: vad som finns, läget för kalibrering, service och besiktning, och vad som är spärrat. */
export default async function EquipmentPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const user = await requireModule("equipment");
  const { lang } = await getT();
  const m = messages[lang];
  const showAll = (await searchParams).all === "1";
  const admin = isAdmin(user.role);
  const now = new Date();
  const today = todayIso(now);
  const { data, warnDays, choices, linked } = await withUnit(user.unitId, async () => {
    const warnDays = await warnDaysFor(user.unitId);
    // Det andra påslagna moduler har om utrustningen, t.ex. avvikelserna. Finns ingen visas inget.
    return { data: await loadEquipment(warnDays), warnDays, choices: admin ? await loadChoices() : { users: [], places: [] }, linked: await linkedTo(user, "equipment", lang) };
  });
  const shown = showAll ? data.list : data.active;
  const gone = data.list.length - data.active.length;
  const n = data.active.length;
  // Översikten: allt som görs regelbundet med utrustningen som används, och det som ska göras inom 30 dagar.
  const all = data.active.flatMap((e) => e.checks.map((c) => ({ id: c.id, equipmentId: e.id, equipment: e.label, check: c.name, kind: c.state.kind, next: c.state.next, late: c.late })));
  const counts = dueCounts(all, today);
  const upcoming = all
    .filter((c) => c.late || (c.next && daysBetween(today, c.next) <= 30))
    .sort((a, b) => Number(b.late) - Number(a.late) || (a.next ?? "").localeCompare(b.next ?? "") || a.equipment.localeCompare(b.equipment, "sv"));
  const tiles = [
    { key: "late", n: counts.late, label: m.dashLate, tone: counts.late ? "bg-danger-bg text-danger" : "bg-surface-2 text-ink" },
    { key: "today", n: counts.today, label: m.dashToday, tone: counts.today ? "bg-warn-bg text-warn" : "bg-surface-2 text-ink" },
    { key: "tomorrow", n: counts.tomorrow, label: m.dashTomorrow, tone: counts.tomorrow ? "bg-warn-bg text-warn" : "bg-surface-2 text-ink" },
    { key: "week", n: counts.week, label: m.dashWeek, tone: counts.week ? "bg-brand-soft text-brand-deep" : "bg-surface-2 text-ink" },
    { key: "month", n: counts.month, label: m.dashMonth, tone: counts.month ? "bg-brand-soft text-brand-deep" : "bg-surface-2 text-ink" },
    { key: "ok", n: counts.ok, label: m.dashOk, tone: "bg-ok-bg text-ok" },
  ];
  const when = (c: (typeof all)[number]) => {
    if (c.late || !c.next) return m.upcomingLate;
    const days = daysBetween(today, c.next);
    return days <= 0 ? m.dashToday : days === 1 ? m.dashTomorrow : fmt(m.upcomingDays, { n: days });
  };

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={n === 0 ? m.summaryEmpty : fmt(m.summary, { equipment: n === 1 ? m.countOne : fmt(m.countMany, { n }), blocked: data.total.blocked, late: data.total.late, soon: data.total.soon, days: warnDays })} />

      {admin && (
        <section className="card p-6">
          <Fold summary={`+ ${m.newEquipment}`} startOpen={data.list.length === 0}>
            <EquipmentForm m={m} users={choices.users} places={choices.places} />
          </Fold>
          <Link href="/equipment/import" className="flex min-h-12 items-center self-start text-sm font-semibold text-brand-text underline">{m.imLink}</Link>
        </section>
      )}

      {all.length > 0 && (
        <section aria-labelledby="equipment-dash-title" className="card flex flex-col gap-4 p-6">
          <div>
            <h2 id="equipment-dash-title" className="h2">{m.dashTitle}</h2>
            <p className="text-sm text-muted">{m.dashLead}</p>
          </div>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {tiles.map((t) => (
              <div key={t.key} className={`flex flex-col-reverse gap-1 rounded-2xl p-4 ${t.tone}`}>
                <dt className="text-sm font-semibold">{t.label}</dt>
                <dd className="text-3xl font-bold tabular-nums">{t.n}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-2">
            <h3 id="equipment-upcoming-title" className="font-semibold">{m.upcomingTitle}</h3>
            {upcoming.length === 0 ? (
              <p className="text-muted">{m.upcomingNone}</p>
            ) : (
              <ul aria-labelledby="equipment-upcoming-title" className="flex flex-col divide-y divide-line text-sm">
                {upcoming.slice(0, 40).map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                    <Chip tone={c.late ? "danger" : "brand"}>{when(c)}</Chip>
                    <Link href={`/equipment/${c.equipmentId}`} className="flex min-h-12 min-w-0 flex-1 basis-56 items-center font-semibold text-brand-text underline">{fmt(m.yearItem, { check: c.check, name: c.equipment })}</Link>
                    {c.next && <span className="text-muted">{formatDay(fromIso(c.next), now, lang)}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <section aria-labelledby="equipment-list-title" className="card flex flex-col gap-3 p-6">
        <h2 id="equipment-list-title" className="h2">{m.listTitle}</h2>
        {shown.length === 0 ? (
          <p className="text-muted">{admin ? m.empty : m.emptyReader}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {shown.map((e) => (
              <li key={e.id} className="flex flex-col gap-1.5 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Link href={`/equipment/${e.id}`} className="flex min-h-12 items-center font-semibold text-brand-text underline">{e.label}</Link>
                  {e.active && e.blocking.length > 0 && <Chip tone="danger">{m.blocked}</Chip>}
                  {!e.active && <Chip tone="neutral">{m.inactive}</Chip>}
                  {e.place && <span className="text-sm text-muted">{e.place.name}</span>}
                </div>
                {e.checks.length === 0 ? (
                  <p className="text-sm text-muted">{m.noChecks}</p>
                ) : (
                  <ul className="flex flex-col gap-1.5 text-sm">
                    {e.checks.map((c) => (
                      <li key={c.id} className="flex flex-wrap items-center gap-2">
                        <StatusChip kind={c.state.kind} m={m} />
                        <span className="min-w-0 flex-1 basis-48">{fmt(m.rowLine, { check: c.name, text: statusLine(c.state, c.latest ? toIso(c.latest.doneAt) : null, m, now, lang) })}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {linked.map((l) => {
                  const count = countLinked(l.rows.filter((r) => r.subjectId === e.id), today);
                  return count.year + count.open > 0 ? <p key={l.key} className="text-sm">{fmt(m.linkedLine, { title: l.title, n: count.year, open: count.open })}</p> : null;
                })}
              </li>
            ))}
          </ul>
        )}
        {gone > 0 && <Link href={showAll ? "/equipment" : "/equipment?all=1"} className="flex min-h-12 items-center self-start text-sm font-semibold text-brand-text underline">{showAll ? m.hideInactive : m.showInactive}</Link>}
      </section>
    </>
  );
}
