import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Fold } from "@/components/app/fold";
import { Hero } from "@/components/app/hero";
import { fromIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { messages } from "@/modules/compliance/messages";
import { statusLabel, statusTone, type Status } from "@/modules/compliance/rules";
import { requireModule } from "@/modules/guard";
import { MODULES } from "@/modules/registry";
import { listsFor } from "../load";
import { JudgeForm, PlanButton, RemoveOwnButton } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** En kravlista: varje krav med var det står, läget, underlaget från modulerna och företagets egen bedömning. */
export default async function ListPage({ params }: { params: Promise<{ list: string }> }) {
  const user = await requireModule("compliance");
  const { list: key } = await params;
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const admin = isAdmin(user.role);
  const loaded = (await listsFor(user, lang)).lists.find((l) => l.list.key === key);
  if (!loaded) notFound();
  const { list, groups, summary: s } = loaded;
  const day = (iso: string) => formatDay(fromIso(iso), now, lang);
  // Underlaget om handlingsplanen kommer från den här modulen, men hör till grunden: det heter som den.
  const moduleName = (k: string) => (k === "compliance" ? m.planModule : (MODULES.find((x) => x.key === k)?.menu.label[lang] ?? k));

  return (
    <>
      <Hero eyebrow={m.title} title={list.name[lang]} summary={fmt(m.summary, s)}>
        <Link href="/compliance" className="btn-on-fade">{m.back}</Link>
        <Link href={`/compliance/${list.key}/print`} className="btn-light">{m.printOpen}</Link>
      </Hero>
      <p className="text-sm text-muted">{fmt(m.sourceLine, { source: list.source[lang] })}</p>

      {groups.map((g, gi) => (
        <section key={gi} aria-labelledby={`compliance-group-${gi}-title`} className="flex flex-col gap-3">
          <h2 id={`compliance-group-${gi}-title`} className="h2">{g.title[lang]}</h2>
          <ul className="flex flex-col gap-3">
            {g.rows.map((r) => {
              const id = r.req.key.replace(/\./g, "-");
              return (
                <li key={r.req.key} id={id} aria-labelledby={`${id}-title`} className="card flex scroll-mt-24 flex-col gap-3 p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p id={`${id}-title`} className="min-w-0 flex-1 basis-64 font-semibold"><span className="text-muted">{r.req.ref}</span> {r.req.text[lang]}</p>
                    <Chip tone={statusTone(r.status)}>{statusLabel(r.status, m)}</Chip>
                  </div>
                  {r.req.help && <p className="text-sm text-muted">{r.req.help[lang]}</p>}

                  {r.evidence.length > 0 ? (
                    <div className="flex flex-col gap-1.5">
                      <p className="text-sm font-semibold">{m.evidence}</p>
                      <ul className="flex flex-col gap-1.5 text-sm">
                        {r.evidence.map((e) => (
                          <li key={e.key} className="flex flex-wrap items-center gap-2">
                            <Chip tone={statusTone(e.status)}>{statusLabel(e.status, m)}</Chip>
                            <span className="min-w-0 flex-1 basis-48">{fmt(m.evidenceLine, { module: moduleName(e.module), text: e.text })}</span>
                            <Link href={e.href} className="flex min-h-12 items-center font-semibold text-brand-text underline">{m.open}</Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    !r.own && <p className="text-sm text-muted">{m.evidenceNone}</p>
                  )}

                  {r.own && (
                    <div className="flex flex-col gap-1 rounded-xl bg-brand-soft p-3.5 text-sm text-brand-deep">
                      <p className="font-semibold">{m.ownTitle}</p>
                      <p>{fmt(m.ownLine, { status: statusLabel(r.own.status as Status, m), name: r.own.judgedByName || m.someone, day: day(r.own.judgedAt) })}</p>
                      {r.own.note && <p className="whitespace-pre-line">{r.own.note}</p>}
                      {r.stale && <p className="font-semibold">{m.ownStale}</p>}
                      {r.auto && r.auto !== r.own.status && <p>{fmt(m.ownDiffers, { status: statusLabel(r.auto, m).toLowerCase() })}</p>}
                    </div>
                  )}

                  {r.action && <Link href={`/plan#a-${r.action.id}`} className="self-start text-sm font-semibold text-brand-text underline">{fmt(m.inPlan, { title: r.action.title })}</Link>}

                  {admin && (
                    <>
                      {!r.action && (r.status === "missing" || r.status === "review") && <PlanButton m={m} listKey={list.key} reqKey={r.req.key} />}
                      <Fold small summary={r.own ? m.judgeChange : m.judge}>
                        {r.evidence.length > 0 && <p className="pb-2 text-[13px] text-muted">{m.ownOverrides}</p>}
                        <JudgeForm m={m} listKey={list.key} reqKey={r.req.key} own={r.own} />
                        {r.own && <RemoveOwnButton m={m} listKey={list.key} reqKey={r.req.key} />}
                      </Fold>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
