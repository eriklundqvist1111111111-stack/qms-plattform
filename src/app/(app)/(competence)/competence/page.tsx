import type { Metadata } from "next";
import Link from "next/link";
import { Chip, type Tone } from "@/components/app/chip";
import { Fold } from "@/components/app/fold";
import { Hero } from "@/components/app/hero";
import { EXPIRY_TONE, expiryChip } from "@/core/expiry";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { competenceContent } from "@/modules/competence/content-for";
import { messages } from "@/modules/competence/messages";
import { introState, type Cell } from "@/modules/competence/rules";
import { introQrOn, loadCompetence, loadIntroRuns, loadUsers, warnDaysFor } from "@/modules/competence/store";
import { requireModule } from "@/modules/guard";
import { IntroQrSwitch, RemoveIntroRun, StaffForm } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Kompetensen: personalen, vad var och en har och läget för det. */
export default async function CompetencePage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const user = await requireModule("competence");
  const { lang, m: t } = await getT();
  const m = messages[lang];
  const all = (await searchParams).all === "1";
  const admin = isAdmin(user.role);
  const intro = competenceContent(user.pack).intro;
  const { data, warnDays, users, qr, runs } = await withUnit(user.unitId, async () => {
    const warnDays = await warnDaysFor(user.unitId);
    return { data: await loadCompetence(warnDays), warnDays, users: admin ? await loadUsers() : [], qr: await introQrOn(), runs: await loadIntroRuns() };
  });
  const active = data.people.filter((p) => p.active);
  const shown = all ? data.people : active;
  const gone = data.people.length - active.length;

  const chip = (c: Cell): { tone: Tone; label: string } => (c.status === "missing" ? { tone: "warn", label: t.expiry.chipMissing } : { tone: EXPIRY_TONE[c.status.kind], label: expiryChip(c.status, t.expiry) });

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title} summary={active.length === 0 ? m.summaryEmpty : fmt(m.summary, { people: active.length === 1 ? m.countPerson : fmt(m.countPeople, { n: active.length }), expired: data.total.expired, soon: data.total.soon, days: warnDays, missing: data.total.missing })}>
        <Link href="/competence/skills" className="btn-on-fade">{m.manageSkills}</Link>
        {canWrite(user.role) && <Link href="/competence/record" className="btn-light">{m.addRecord}</Link>}
      </Hero>

      {admin && (
        <section className="card p-6">
          <Fold summary={`+ ${m.newStaff}`} startOpen={data.people.length === 0}>
            <StaffForm m={m} users={users} />
          </Fold>
        </section>
      )}

      <section aria-labelledby="competence-people-title" className="card flex flex-col gap-3 p-6">
        <h2 id="competence-people-title" className="h2">{m.people}</h2>
        {shown.length === 0 ? (
          <p className="text-muted">{admin ? m.peopleEmpty : m.peopleEmptyReader}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {shown.map((p) => {
              const state = introState(intro, p.introDone);
              return (
                <li key={p.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <Link href={`/competence/${p.id}`} className="flex min-h-12 items-center font-semibold text-brand-text underline">{p.name}</Link>
                    <span className="text-sm text-muted">{p.title || m.noTitle}</span>
                    {!p.active && <Chip tone="neutral">{m.inactive}</Chip>}
                  </div>
                  {p.cells.length === 0 && state.complete ? (
                    <p className="text-sm text-muted">{m.noSkills}</p>
                  ) : (
                    <ul className="flex flex-col gap-1.5 text-sm">
                      {p.cells.map((c) => {
                        const s = chip(c);
                        return (
                          <li key={c.skillId} className="flex flex-wrap items-center gap-2">
                            <Chip tone={s.tone}>{s.label}</Chip>
                            <span className="min-w-0 flex-1 basis-48">{c.skillName}</span>
                          </li>
                        );
                      })}
                      {!state.complete && (
                        <li className="flex flex-wrap items-center gap-2">
                          <Chip tone="neutral">{m.introChipTodo}</Chip>
                          <span className="min-w-0 flex-1 basis-48">{m.intro} ({fmt(m.introCount, { n: state.done, total: state.total })})</span>
                        </li>
                      )}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {gone > 0 && <Link href={all ? "/competence" : "/competence?all=1"} className="flex min-h-12 items-center self-start text-sm font-semibold text-brand-text underline">{all ? m.hideInactive : m.showInactive}</Link>}
      </section>

      <section id="intro-qr" aria-labelledby="intro-qr-title" className="card flex flex-col gap-3 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="intro-qr-title" className="h2">{m.qrTitle}</h2>
          <Chip tone={qr ? "ok" : "neutral"}>{qr ? m.qrOn : m.qrOff}</Chip>
        </div>
        <p className="text-muted">{m.qrLead}</p>
        {qr && <p>{m.qrOnHelp} {admin && <Link href="/settings/places" className="font-semibold text-brand-text underline">{m.qrPlaces}</Link>}</p>}
        {admin && <IntroQrSwitch m={m} on={qr} />}
        {(qr || runs.length > 0) && (
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <h3 className="font-semibold">{m.qrRuns}</h3>
            {runs.length === 0 ? (
              <p className="text-muted">{m.qrRunsEmpty}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {runs.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 py-2 first:pt-0 last:pb-0">
                    <div className="flex min-h-12 flex-col justify-center">
                      <span className="font-semibold">{r.name}</span>
                      <span className="text-sm text-muted">{fmt(r.placeName ? m.qrRunPlace : m.qrRunLine, { day: formatDay(r.doneAt, new Date(), lang), n: r.points.length, place: r.placeName })}</span>
                    </div>
                    {admin && <RemoveIntroRun m={m} id={r.id} name={r.name} />}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </>
  );
}
