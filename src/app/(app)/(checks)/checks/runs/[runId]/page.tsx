import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { PrintButton } from "@/components/app/print-button";
import { prisma } from "@/core/db";
import { formatStamp } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isModuleOn } from "@/core/modules";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/checks/messages";
import { readResults, resultText, summary, type Result } from "@/modules/checks/rules";
import { requireModule } from "@/modules/guard";
import { MODULES } from "@/modules/registry";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].protocol };
}

/** Protokollet från en genomförd kontroll: varje punkt med svar, och vad bristerna blev. Går att skriva ut. */
export default async function ProtocolPage({ params }: { params: Promise<{ runId: string }> }) {
  const user = await requireModule("checks");
  const m = messages[user.lang];
  const { runId } = await params;
  const run = await withUnit(user.unitId, () => prisma.checkRun.findFirst({ where: { id: runId }, include: { doneBy: { select: { name: true } } } }));
  if (!run) notFound();
  const results = readResults(run.results);
  const n = summary(results);
  const by = run.doneBy?.name ?? (run.doneByName ? fmt(m.viaQrBy, { name: run.doneByName }) : m.qrActor);
  const label = { ok: m.ok, issue: m.issue, na: m.na } as const;
  const tone = { ok: "ok", issue: "danger", na: "neutral" } as const;
  // Länken till det bristen blev: ärendet om avvikelserna är på, annars åtgärden i handlingsplanen.
  const href = (issue: NonNullable<Result["issue"]>) => (issue.kind === "action" ? `/plan#a-${issue.id}` : isModuleOn(MODULES, user, issue.kind) ? `/${issue.kind}/${issue.id}` : null);

  return (
    <>
      <div className="no-print">
        <Hero eyebrow={m.protocol} title={run.checklistName} summary={fmt(m.protocolDone, { date: formatStamp(run.doneAt), name: by })}>
          <Link href={`/checks/${run.checklistId}`} className="btn-on-fade">{m.back}</Link>
          <PrintButton label={m.print} />
        </Hero>
      </div>
      <section aria-label={m.protocol} className="card flex flex-col gap-4 p-6 print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-muted">{user.companyName}{run.placeName ? ` · ${run.placeName}` : ""}</p>
          <h2 className="h2">{fmt(m.protocolOf, { name: run.checklistName })}</h2>
          <p>{fmt(m.protocolDone, { date: formatStamp(run.doneAt), name: by })}</p>
          <p className="font-semibold">{n.issue ? resultText(results, m) : `${m.resultAllOk} (${resultText(results, m)})`}</p>
        </div>
        <table className="w-full border-collapse text-sm leading-5">
          <thead>
            <tr className="bg-fade-soft text-left text-brand-deep print:bg-transparent">
              <th className="rounded-l-xl px-2 py-2.5 font-semibold md:px-3">{m.colItem}</th>
              <th className="rounded-r-xl px-2 py-2.5 font-semibold md:px-3">{m.colAnswer}</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r, i) => {
              const link = r.issue ? href(r.issue) : null;
              return (
                <tr key={i} className="border-t border-line align-top first:border-t-0">
                  <td className="px-2 py-3 md:px-3">
                    <span className="block break-words">{i + 1}. {r.text}</span>
                    {r.note && <span className="block text-muted">{r.note}</span>}
                    {r.issue && (
                      <span className="block font-semibold">
                        {link ? <Link href={link} className="text-brand-text underline">{fmt(m.becameIssue, { label: r.issue.label })}</Link> : fmt(m.becameIssue, { label: r.issue.label })}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-3 md:px-3"><Chip tone={tone[r.result]}>{label[r.result]}</Chip></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {run.note && (
          <div>
            <h3 className="text-[17px] leading-6 font-semibold">{m.runNote}</h3>
            <p className="break-words whitespace-pre-line">{run.note}</p>
          </div>
        )}
      </section>
    </>
  );
}
