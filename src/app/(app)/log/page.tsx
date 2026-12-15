import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { auditPage, PAGE_SIZE } from "@/core/audit-store";
import type { AuditWords } from "@/core/audit-text";
import { requireUser } from "@/core/auth";
import { findQuestion } from "@/core/guide";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canReadLog } from "@/core/roles";
import { describeModule } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";
import { PACKS, packOf } from "@/packs/registry";
import { CheckLog } from "./check";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.log.title };
}

/** Ändringsloggen: allt som har ändrats, av vem och när. Kan inte ändras eller tas bort. */
export default async function LogPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requireUser();
  if (!canReadLog(user.role)) redirect("/settings");
  const { m, lang } = await getT();
  const t = m.log;
  const words: AuditWords = {
    m: m.audit,
    roles: m.roles,
    languages: { SV: m.settings.langSv, EN: m.settings.langEn },
    onOff: { on: m.common.on, off: m.common.off },
    moduleName: (key) => MODULES.find((mod) => mod.key === key)?.name[lang] ?? key,
    describeModule: (entry) => describeModule(entry, lang),
    packName: (key) => PACKS.find((p) => p.key === key)?.name[lang] ?? key,
    guideQuestion: (key) => findQuestion(packOf(user.pack).guide, key)?.text[lang] ?? key,
  };
  const page = Math.max(1, Math.floor(Number((await searchParams).page)) || 1);
  const { rows, total } = await auditPage(user, page, words);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <>
      <Hero eyebrow={m.settings.title} title={t.title} />
      <section className="card flex flex-col gap-4 p-6">
        <p className="max-w-[70ch] text-muted">{t.lead}</p>
        <CheckLog t={t} />
      </section>
      <section className="card px-6 py-2">
        {rows.length === 0 ? (
          <p className="py-4 text-muted">{t.empty}</p>
        ) : (
          <ol className="flex flex-col divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-1.5 py-3.5">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
                  <span className="id text-muted" title={fmt(t.entry, { seq: r.seq })}>{r.at}</span>
                  <span className="min-w-0 flex-1 basis-64 font-semibold">{r.title}</span>
                  <span className="text-sm text-muted">{r.who}</span>
                </div>
                {r.wholeCompany && <div><Chip tone="neutral">{t.wholeCompany}</Chip></div>}
                {r.changes.length > 0 && (
                  <dl className="grid gap-x-4 gap-y-0.5 text-sm leading-5 sm:grid-cols-[max-content_1fr]">
                    {r.changes.map((c) => (
                      <div key={c.field} className="contents">
                        <dt className="text-muted">{c.field}</dt>
                        <dd className="min-w-0 break-words">
                          {c.from && <span className="text-muted line-through">{c.from}</span>}
                          {c.from && c.to && <span aria-hidden="true" className="text-muted"> → </span>}
                          {c.to}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
      {pages > 1 && (
        <nav aria-label={t.pages} className="flex flex-wrap items-center gap-3">
          {page > 1 && <Link href={`/log?page=${page - 1}`} className="btn-secondary">← {t.newer}</Link>}
          <span className="text-sm text-muted">{fmt(t.pageOf, { page, pages, total })}</span>
          {page < pages && <Link href={`/log?page=${page + 1}`} className="btn-secondary">{t.older} →</Link>}
        </nav>
      )}
    </>
  );
}
