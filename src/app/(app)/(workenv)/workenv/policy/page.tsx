import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { fromIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";
import { workEnvContent } from "@/modules/workenv/content-for";
import { messages } from "@/modules/workenv/messages";
import { canAdopt, nextDue, partText } from "@/modules/workenv/rules";
import { AdoptForm, PartForm, ReopenButton } from "../parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].policyTitle };
}

/** Arbetsmiljöpolicyn: delarna med förslag på text. Alla som kan skriva får vara med; den ansvariga fastställer. */
export default async function PolicyPage() {
  const user = await requireModule("workenv");
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const parts = workEnvContent(user.pack).policy;
  const policy = await withUnit(user.unitId, () => prisma.workPolicy.findFirst());
  const adopted = !!policy?.adoptedAt;
  const write = canWrite(user.role);
  const admin = isAdmin(user.role);
  const done = policy?.doneParts ?? [];
  const summary = adopted
    ? fmt(m.policyAdopted, { day: formatDay(policy!.adoptedAt!, now, lang), name: policy!.adoptedByName || m.someone, next: formatDay(fromIso(nextDue(todayIso(policy!.adoptedAt!))), now, lang) })
    : fmt(m.policyDraft, { n: parts.filter((p) => done.includes(p.key)).length, total: parts.length });
  return (
    <>
      <Hero eyebrow={m.title} title={m.policyTitle} summary={summary}>
        <Link href="/workenv" className="btn-on-fade">{m.back}</Link>
        <Link href="/workenv/policy/print" className="btn-on-fade">{m.print}</Link>
      </Hero>
      <p className="text-muted">{adopted ? m.policyLocked : write ? m.policyHelp : m.policyReadOnly}</p>
      <ol className="flex flex-col gap-3">
        {parts.map((p, i) => {
          const isDone = done.includes(p.key);
          const text = partText(policy?.content, p, lang);
          return (
            <li key={p.key} className="card flex min-w-0 flex-col gap-3 p-6" data-testid="policy-part">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="caption">{fmt(m.part, { n: i + 1, total: parts.length })}</span>
                  <h2 id={`part-${p.key}-title`} className="h2">{p.title[lang]}</h2>
                </div>
                <Chip tone={isDone ? "ok" : "neutral"}>{isDone ? m.partChip : m.partChipTodo}</Chip>
              </div>
              {adopted || !write ? (
                <p className="leading-relaxed whitespace-pre-line">{text}</p>
              ) : (
                <>
                  <p className="text-sm text-muted">{p.hint[lang]}</p>
                  <PartForm m={m} partKey={p.key} text={text} done={isDone} />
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
