import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Fold } from "@/components/app/fold";
import { Hero } from "@/components/app/hero";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { competenceContent } from "@/modules/competence/content-for";
import { messages } from "@/modules/competence/messages";
import { loadCompetence, warnDaysFor } from "@/modules/competence/store";
import { requireModule } from "@/modules/guard";
import { SkillActiveButton, SkillForm } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].skills };
}

/** Kompetenserna som finns hos företaget: namn, giltighetstid och om alla ska ha dem. */
export default async function SkillsPage() {
  const user = await requireModule("competence");
  const { lang } = await getT();
  const m = messages[lang];
  const admin = isAdmin(user.role);
  const data = await withUnit(user.unitId, async () => loadCompetence(await warnDaysFor(user.unitId)));
  const taken = new Set(data.skills.map((s) => s.name.toLowerCase()));
  const holders = (id: string) => data.holders.get(id) ?? 0;
  // Förslag som redan finns visas inte.
  const suggestions = competenceContent(user.pack).skills.filter((s) => !taken.has(s.name[lang].toLowerCase()) && !taken.has(s.name.sv.toLowerCase())).map((s) => ({ key: s.key, name: s.name[lang], months: s.months, forAll: s.forAll ?? false }));

  return (
    <>
      <Hero eyebrow={m.title} title={m.skills} summary={m.skillsLead}>
        <Link href="/competence" className="btn-on-fade">{m.back}</Link>
      </Hero>

      {admin && (
        <section className="card p-6">
          <Fold summary={`+ ${m.newSkill}`} startOpen={data.skills.length === 0}>
            <SkillForm m={m} suggestions={suggestions} />
          </Fold>
        </section>
      )}

      <section aria-labelledby="skills-title" className="card flex flex-col gap-3 p-6">
        <h2 id="skills-title" className="h2">{m.skills}</h2>
        {data.skills.length === 0 ? (
          <p className="text-muted">{admin ? m.skillsEmpty : m.skillsEmptyReader}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {data.skills.map((s) => (
              <li key={s.id} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <b className="min-w-0 font-semibold">{s.name}</b>
                  {s.forAll && <Chip tone="info">{m.forAllChip}</Chip>}
                  {!s.active && <Chip tone="neutral">{m.skillOff}</Chip>}
                </div>
                <p className="text-sm text-muted">{s.validMonths ? fmt(m.validFor, { n: s.validMonths }) : m.validOpen} · {fmt(m.holders, { people: holders(s.id) === 1 ? m.countPerson : fmt(m.countPeople, { n: holders(s.id) }) })}</p>
                {admin && (
                  <div className="flex flex-col">
                    {s.active && (
                      <details className="rounded-2xl bg-surface-2 px-4">
                        <summary className="flex min-h-12 cursor-pointer items-center text-sm font-semibold text-brand-text">{m.change}</summary>
                        <SkillForm m={m} skill={{ id: s.id, name: s.name, validMonths: s.validMonths, forAll: s.forAll }} />
                      </details>
                    )}
                    <SkillActiveButton id={s.id} active={!s.active} label={s.active ? m.switchOff : m.switchOn} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {admin && data.skills.length > 0 && <p className="text-[13px] text-muted">{m.skillOffHelp}</p>}
      </section>
    </>
  );
}
