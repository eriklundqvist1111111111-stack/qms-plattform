import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso, todayIso } from "@/core/dates";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { abuseContent } from "@/modules/abuse/content-for";
import { messages } from "@/modules/abuse/messages";
import { canAdopt, nextPlan, partText } from "@/modules/abuse/rules";
import { loadPlan } from "@/modules/abuse/store";
import { requireModule } from "@/modules/guard";
import { privacyFor } from "@/packs/privacy-for";
import { AdoptForm, PartForm, ReopenButton } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].planTitle };
}

/** Planen mot kränkande behandling: delarna med förslag på text. Alla ser den; den ansvariga ändrar och fastställer. */
export default async function AbusePlanPage() {
  const user = await requireModule("abuse");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const parts = abuseContent(user.pack).plan;
  const plan = await withUnit(user.unitId, () => loadPlan());
  const adopted = !!plan?.adoptedAt;
  const admin = isAdmin(user.role);
  const done = plan?.doneParts ?? [];
  const privacy = privacyFor(user.pack, lang);
  const summary = adopted
    ? fmt(m.planAdopted, { day: formatDay(plan!.adoptedAt!, now, lang), name: plan!.adoptedBy?.name ?? (plan!.adoptedByName || m.someone), next: formatDay(fromIso(nextPlan(todayIso(plan!.adoptedAt!))), now, lang) })
    : fmt(m.planDraft, { n: parts.filter((p) => done.includes(p.key)).length, total: parts.length });
  return (
    <>
      <Hero eyebrow={m.title} title={m.planTitle} summary={summary}>
        <Link href="/abuse" className="btn-on-fade">{m.back}</Link>
        <Link href="/abuse/plan/print" className="btn-on-fade">{m.print}</Link>
      </Hero>
      <p className="text-muted">{adopted ? m.planLocked : admin ? m.planHelp : m.planReadOnly}</p>
      <ol className="flex flex-col gap-3">
        {parts.map((p, i) => {
          const isDone = done.includes(p.key);
          const text = partText(plan?.content, p, lang);
          return (
            <li key={p.key} className="card flex min-w-0 flex-col gap-3 p-6" data-testid="plan-part">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="caption">{fmt(m.part, { n: i + 1, total: parts.length })}</span>
                  <h2 id={`part-${p.key}-title`} className="h2">{p.title[lang]}</h2>
                </div>
                <Chip tone={isDone ? "ok" : "neutral"}>{isDone ? m.partChip : m.partChipTodo}</Chip>
              </div>
              {adopted || !admin ? (
                <p className="leading-relaxed whitespace-pre-line">{text}</p>
              ) : (
                <>
                  <p className="text-sm text-muted">{p.hint[lang]}</p>
                  <PartForm m={m} partKey={p.key} text={text} done={isDone} privacy={privacy} />
                </>
              )}
            </li>
          );
        })}
      </ol>
      {admin && (
        <section aria-label={m.adopt} className="bg-soft-card flex flex-col gap-3 rounded-2xl p-6">
          {adopted ? <ReopenButton m={m} /> : canAdopt(parts, done) ? <AdoptForm m={m} /> : <p className="text-muted">{m.errNotAllParts}</p>}
        </section>
      )}
    </>
  );
}
