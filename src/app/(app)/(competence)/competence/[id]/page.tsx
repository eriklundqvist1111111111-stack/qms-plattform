import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip, type Tone } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso, toIso } from "@/core/dates";
import { EXPIRY_TONE, expiryChip, expiryText } from "@/core/expiry";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { competenceContent } from "@/modules/competence/content-for";
import { messages } from "@/modules/competence/messages";
import { introState } from "@/modules/competence/rules";
import { loadCompetence, loadUsers, warnDaysFor } from "@/modules/competence/store";
import { requireModule } from "@/modules/guard";
import { IntroList, RemoveRecordButton, StaffActiveButton, StaffForm } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** En person: kompetenserna med läge och tidigare tillfällen, introduktionen och uppgifterna. */
export default async function StaffPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("competence");
  const { id } = await params;
  const { lang, m: t } = await getT();
  const m = messages[lang];
  const now = new Date();
  const admin = isAdmin(user.role);
  const write = canWrite(user.role);
  const points = competenceContent(user.pack).intro;
  const { data, users } = await withUnit(user.unitId, async () => ({ data: await loadCompetence(await warnDaysFor(user.unitId)), users: admin ? await loadUsers() : [] }));
  const person = data.people.find((p) => p.id === id);
  if (!person) notFound();
  const day = (iso: string) => formatDay(fromIso(iso), now, lang);
  const state = introState(points, person.introDone);
  const mine = data.records.filter((r) => r.staffId === person.id);

  return (
    <>
      <Hero eyebrow={m.title} title={person.name} summary={`${person.title || m.noTitle}${person.user ? ` · ${fmt(m.linkedUser, { name: person.user.name })}` : ""}`}>
        <Link href="/competence" className="btn-on-fade">{m.back}</Link>
        {write && person.active && <Link href={`/competence/record?person=${person.id}`} className="btn-light">{m.addRecord}</Link>}
      </Hero>

      {!person.active && (
        <section className="bg-soft-card flex flex-col gap-3 rounded-2xl p-6">
          <p><Chip tone="neutral">{m.inactive}</Chip></p>
          <p className="text-sm">{m.inactiveHelp}</p>
          {admin && <StaffActiveButton id={person.id} active label={m.setActive} />}
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="person-skills-title" className="card flex min-w-0 flex-col gap-3 p-6">
          <h2 id="person-skills-title" className="h2">{m.personSkills}</h2>
          {person.cells.length === 0 ? (
            <p className="text-muted">{m.noSkills}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {person.cells.map((c) => {
                const chip: { tone: Tone; label: string } = c.status === "missing" ? { tone: "warn", label: t.expiry.chipMissing } : { tone: EXPIRY_TONE[c.status.kind], label: expiryChip(c.status, t.expiry) };
                const history = mine.filter((r) => r.skillId === c.skillId && r.id !== c.record?.id);
                return (
                  <li key={c.skillId} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <b className="min-w-0 font-semibold">{c.skillName}</b>
                      <Chip tone={chip.tone}>{chip.label}</Chip>
                    </div>
                    {c.status === "missing" || !c.record ? (
                      <p className="text-sm text-muted">{m.missingText}</p>
                    ) : (
                      <>
                        <p className="text-sm">{expiryText(c.status, c.record.expiresAt ? day(c.record.expiresAt) : "", t.expiry)}. <span className="text-muted">{fmt(m.taken, { day: day(c.record.takenAt) })}</span></p>
                        {c.record.note && <p className="text-sm text-muted">{c.record.note}</p>}
                        {admin && <RemoveRecordButton m={m} id={c.record.id} />}
                      </>
                    )}
                    {history.length > 0 && (
                      <details className="rounded-2xl bg-surface-2 px-4">
                        <summary className="flex min-h-12 cursor-pointer items-center text-sm font-semibold text-brand-text">{m.history} ({history.length})</summary>
                        <ul className="flex flex-col gap-1 pb-3 text-sm">
                          {history.map((r) => (
                            <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-3">
                              <span>{fmt(m.taken, { day: day(r.takenAt) })}{r.note ? ` · ${r.note}` : ""}</span>
                              {admin && <RemoveRecordButton m={m} id={r.id} />}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="person-intro-title" className="card flex min-w-0 flex-col gap-3 p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 id="person-intro-title" className="h2">{m.intro}</h2>
            <Chip tone={state.complete ? "ok" : "neutral"}>{state.complete ? m.introChipDone : m.introChipTodo}</Chip>
          </div>
          <p className="text-sm text-muted">{m.introLead}</p>
          <p>{state.complete && person.introDoneAt ? fmt(m.introDone, { day: day(toIso(person.introDoneAt)) }) : fmt(m.introState, { n: state.done, total: state.total })}</p>
          <IntroList staffId={person.id} points={points.map((p) => ({ key: p.key, text: p.text[lang] }))} done={person.introDone} canEdit={write && person.active} />
        </section>
      </div>

      {admin && person.active && (
        <section className="card flex flex-col gap-3 p-6">
          <details>
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.editStaff}</summary>
            <StaffForm m={m} users={users} staff={{ id: person.id, name: person.name, title: person.title, userId: person.userId ?? "" }} />
          </details>
          <StaffActiveButton id={person.id} active={false} label={m.setInactive} />
          <p className="text-[13px] text-muted">{m.inactiveHelp}</p>
        </section>
      )}
    </>
  );
}
