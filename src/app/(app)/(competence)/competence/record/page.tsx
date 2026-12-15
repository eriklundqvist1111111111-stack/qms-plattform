import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { todayIso } from "@/core/dates";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/competence/messages";
import { loadCompetence, warnDaysFor } from "@/modules/competence/store";
import { requireModule } from "@/modules/guard";
import { RecordForm } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].addRecord };
}

/** Registrerar en kurs eller ett intyg för en eller flera personer på en gång. */
export default async function RecordPage({ searchParams }: { searchParams: Promise<{ person?: string; skill?: string }> }) {
  const user = await requireModule("competence", { write: true });
  const { lang } = await getT();
  const m = messages[lang];
  const { person = "", skill = "" } = await searchParams;
  const data = await withUnit(user.unitId, async () => loadCompetence(await warnDaysFor(user.unitId)));
  const skills = data.skills.filter((s) => s.active);
  const staff = data.people.filter((p) => p.active);
  const back = staff.some((p) => p.id === person) ? `/competence/${person}` : "/competence";

  return (
    <>
      <Hero eyebrow={m.title} title={m.addRecord} summary={m.recordLead}>
        <Link href={back} className="btn-on-fade">{m.back}</Link>
      </Hero>

      <section className="card flex flex-col gap-3 p-6">
        {skills.length === 0 ? (
          <>
            <p>{m.noSkillsYet}</p>
            <Link href="/competence/skills" className="btn-secondary self-start">{m.manageSkills}</Link>
          </>
        ) : staff.length === 0 ? (
          <>
            <p>{m.noStaffYet}</p>
            <Link href="/competence" className="btn-secondary self-start">{m.back}</Link>
          </>
        ) : (
          <RecordForm m={m} skills={skills.map((s) => ({ id: s.id, name: s.name, validMonths: s.validMonths }))} staff={staff.map((p) => ({ id: p.id, name: p.name, title: p.title }))} today={todayIso()} skillId={skills.some((s) => s.id === skill) ? skill : ""} staffId={person} />
        )}
      </section>
    </>
  );
}
