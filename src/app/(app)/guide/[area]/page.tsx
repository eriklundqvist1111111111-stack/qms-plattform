import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Hero } from "@/components/app/hero";
import { requireUser } from "@/core/auth";
import { areaAfter, findArea, questionState } from "@/core/guide";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { guideAreas, guideFor } from "@/packs/guide-for";
import { AreaQuestions } from "./questions";

type Props = { params: Promise<{ area: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const user = await requireUser();
  const { m, lang } = await getT();
  const area = findArea(guideAreas(user), (await params).area);
  return { title: area ? `${m.guide.title}: ${area.name[lang]}` : m.guide.title };
}

/** Ett område i guiden: frågorna, med svaren som sparas direkt. */
export default async function GuideAreaPage({ params }: Props) {
  const user = await requireUser();
  const { m, lang } = await getT();
  const g = m.guide;
  const { areas, data } = await guideFor(user, { sync: true });
  const area = findArea(areas, (await params).area);
  if (!area) notFound();
  const index = areas.indexOf(area);
  const next = areaAfter(areas, area.slug);
  const admin = isAdmin(user.role);
  const questions = area.questions.map((q) => {
    const s = questionState(q, data);
    return { key: q.key, text: q.text[lang], action: q.action[lang], why: q.why[lang], answer: s.answer, auto: s.auto ? q.auto!.text[lang] : null, link: q.link ? { href: q.link.href, label: q.link.label[lang] } : null };
  });
  return (
    <>
      <Hero eyebrow={`${g.title} · ${fmt(g.areaOf, { n: index + 1, total: areas.length })}`} title={area.name[lang]} summary={area.intro[lang]}>
        <Link href="/guide" className="btn-on-fade">{g.back}</Link>
      </Hero>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${areas.length}, minmax(0, 1fr))` }} aria-hidden="true">
        {areas.map((a, i) => <span key={a.slug} className={`h-1.5 rounded-full ${i < index ? "bg-brand" : i === index ? "bg-accent" : "bg-line"}`} />)}
      </div>
      <p className="text-muted">{admin ? g.areaHelp : g.readOnly}</p>
      <AreaQuestions
        questions={questions}
        readOnly={!admin}
        words={{ yes: g.yes, no: g.no, unsure: g.unsure, question: g.question, becomes: g.becomes, autoBadge: g.autoBadge, saveFailed: g.saveFailed }}
      />
      <div>
        <Link href={next ? `/guide/${next.slug}` : "/guide"} className="btn-primary">{next ? fmt(g.nextArea, { name: next.name[lang] }) : g.finish}</Link>
      </div>
    </>
  );
}
