import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Hero } from "@/components/app/hero";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { riskAreas } from "@/modules/risks/areas";
import { messages } from "@/modules/risks/messages";
import { riskSourceKey } from "@/modules/risks/rules";
import { loadRisks } from "@/modules/risks/store";
import { QuestionCard } from "../parts";

type Props = { params: Promise<{ area: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const user = await requireModule("risks");
  const { lang } = await getT();
  const slug = (await params).area;
  const area = riskAreas(user.pack).find((a) => a.slug === slug);
  return { title: area ? `${messages[lang].eyebrow}: ${area.name[lang]}` : messages[lang].title };
}

/** Ett område i riskbedömningen: frågorna, med svaren. */
export default async function RiskAreaPage({ params }: Props) {
  const user = await requireModule("risks");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const areas = riskAreas(user.pack);
  const slug = (await params).area;
  const index = areas.findIndex((a) => a.slug === slug);
  const area = areas[index];
  if (!area) notFound();
  const data = await withUnit(user.unitId, () => loadRisks(areas));
  const next = areas[index + 1];
  const write = canWrite(user.role);
  return (
    <>
      <Hero eyebrow={`${m.eyebrow} · ${fmt(m.areaOf, { n: index + 1, total: areas.length })}`} title={area.name[lang]} summary={area.intro[lang]}>
        <Link href="/risks" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${areas.length}, minmax(0, 1fr))` }} aria-hidden="true">
        {areas.map((a, i) => <span key={a.slug} className={`h-1.5 rounded-full ${i < index ? "bg-brand" : i === index ? "bg-accent" : "bg-line"}`} />)}
      </div>
      <p className="text-muted">{write ? m.areaHelp : m.readOnly}</p>
      <ol className="flex flex-col gap-3">
        {area.questions.map((q, i) => {
          const row = data.byKey.get(q.key);
          const a = row ? data.actionBySource.get(riskSourceKey(row.id)) : undefined;
          const openAction = a && !a.doneAt ? fmt(m.openAction, { title: a.dueDate ? fmt(m.openActionDue, { title: a.title, day: formatDay(a.dueDate, now, lang) }) : a.title }) : null;
          return (
            <QuestionCard
              key={q.key}
              questionKey={q.key}
              number={i + 1}
              text={q.text[lang]}
              m={m}
              saved={row ? { answer: row.answer, probability: row.probability, consequence: row.consequence, note: row.note } : null}
              openAction={openAction}
              suggestion={q.action[lang]}
              people={data.people}
              me={user.id}
              readOnly={!write}
            />
          );
        })}
      </ol>
      <div>
        <Link href={next ? `/risks/${next.slug}` : "/risks"} className="btn-primary">{next ? fmt(m.nextArea, { name: next.name[lang] }) : m.finish}</Link>
      </div>
    </>
  );
}
