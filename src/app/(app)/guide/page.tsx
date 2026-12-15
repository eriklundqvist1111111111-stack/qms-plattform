import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip, type Tone as ChipTone } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { requireUser } from "@/core/auth";
import type { Tone } from "@/core/guide";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { guideFor } from "@/packs/guide-for";
import { packOf } from "@/packs/registry";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.guide.title };
}

const CHIP: Record<Tone, ChipTone> = { ok: "ok", some: "brand", work: "warn", started: "info", todo: "neutral" };

/** Kom igång-guiden: områdena med läget, och knappen för att börja eller fortsätta. */
export default async function GuidePage() {
  const user = await requireUser();
  const { m, lang } = await getT();
  const g = m.guide;
  const { areas, state } = await guideFor(user, { sync: true });
  if (areas.length === 0) notFound();
  const started = state.answered > 0;
  const label: Record<Tone, string> = { ok: g.toneOk, some: g.toneSome, work: g.toneWork, started: g.toneStarted, todo: g.toneTodo };
  return (
    <>
      <Hero
        eyebrow={g.eyebrow}
        title={state.next ? (started ? g.headContinue : g.headStart) : g.headDone}
        summary={state.next ? `${fmt(g.leadStart, { n: state.total })}${started ? ` ${fmt(g.progress, { answered: state.answered, total: state.total })}` : ""}` : g.leadDone}
      >
        {state.next ? <Link href={`/guide/${state.next}`} className="btn-light">{started ? g.continue : g.start}</Link> : <Link href="/plan" className="btn-light">{g.toPlan}</Link>}
      </Hero>

      <section aria-labelledby="guide-areas-title" className="card flex flex-col gap-2 p-6">
        <h2 id="guide-areas-title" className="h2">{g.areas}</h2>
        <ol className="flex flex-col divide-y divide-line">
          {areas.map((a, i) => {
            const s = state.areas[i]!;
            return (
              <li key={a.slug}>
                <Link href={`/guide/${a.slug}`} className="-mx-3 flex min-h-14 items-center gap-3 rounded-xl px-3 py-3 hover:bg-surface-2">
                  <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-sm font-bold text-brand-deep">{i + 1}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <b className="font-semibold">{a.name[lang]}</b>
                    <small className="text-[13px] leading-[18px] text-muted">{fmt(s.answered === s.total ? g.inPlace : g.answeredOf, { n: s.answered === s.total ? s.inPlace : s.answered, total: s.total })}</small>
                  </span>
                  <Chip tone={CHIP[s.tone]}>{label[s.tone]}</Chip>
                  <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ol>
        <p className="pt-2 text-sm text-muted">{fmt(g.packLine, { name: packOf(user.pack).name[lang] })}</p>
      </section>
    </>
  );
}
