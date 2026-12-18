import { dayKey } from "@/core/format";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { toIso, todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/documents/messages";
import { canApprove, keepUntil, docStatus, isCurrent, isScheduled, isUpcoming, monthsLabel, nextVersion, stageLabel } from "@/modules/documents/rules";
import { warnDaysFor } from "@/modules/documents/store";
import { requireUser } from "@/core/auth";
import { requireModule } from "@/modules/guard";
import { fileSizeText } from "@/core/file-rules";
import { fileStore, prefixFor } from "@/core/files";
import { ownerOf } from "@/modules/documents/files";
import { ackState, readerChoice } from "@/modules/documents/acks";
import { AckButton, FileUpload, MustReadSwitch, PaperAckForm, RemoveAck, RemoveFile } from "../file-parts";
import { DraftForm, ReadersForm, RestoreButton, ReturnForm, SignForm, WithdrawButton, WithdrawDocForm } from "../approval-parts";
import { keepYears } from "@/modules/documents/lifecycle";
import { startDue } from "@/modules/documents/start-due";
import { DeleteForm, EditDocumentForm, VersionForm } from "../forms";
import { isExtended } from "@/core/levels";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** Ett dokument: uppgifterna, den gällande versionen och historiken. */
export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("documents");
  const { m: core } = await getT();
  const m = messages[user.lang];
  const { id } = await params;
  const today = todayIso();
  const data = await withUnit(user.unitId, async () => {
    // En godkänd version vars dag har kommit börjar gälla, om morgonens körning inte redan har gjort det.
    await startDue();
    const doc = await prisma.document.findFirst({
      where: { id },
      include: { area: true, type: true, owner: { select: { name: true } }, versions: { orderBy: [{ signedAt: "desc" }, { createdAt: "desc" }], include: { createdBy: { select: { name: true } }, signatures: { select: { role: true, name: true, signedAt: true }, orderBy: { signedAt: "asc" } }, file: { select: { id: true, name: true, size: true, uploadedByName: true, createdAt: true } } } } },
    });
    if (!doc) return null;
    // Versionen som ska läsas: den som är godkänd och väntar på sin dag om det finns en, annars den gällande.
    const now = doc.versions.find(isScheduled) ?? doc.versions.find(isCurrent);
    return {
      doc,
      // Kvittenserna för den versionen, när dokumentet ska kvitteras.
      acks: doc.mustRead && now ? await ackState(now.id) : null,
      mine: doc.mustRead && now ? await prisma.documentAck.findFirst({ where: { versionId: now.id, userId: user.id }, select: { createdAt: true } }) : null,
      readers: await readerChoice(doc.id),
      keep: await keepYears(),
      warnDays: await warnDaysFor(user.unitId),
      // Finns det någon annan ansvarig som kan godkänna? Annars blir utkastet liggande.
      admins: await prisma.user.count({ where: { active: true, role: "ADMIN" } }),
      areas: await prisma.documentArea.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
      types: await prisma.documentType.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
      people: await prisma.user.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    };
  });
  if (!data) notFound();
  const { doc, warnDays, areas, types, people, acks, mine, admins, readers, keep } = data;
  // Den som bara får se Dokument ska också kunna kvittera: rollen i delen är då läsare, så den egentliga rollen avgör.
  const reads = (await requireUser()).role !== "READER";
  const current = doc.versions.find(isCurrent);
  const status = current ? docStatus(toIso(current.reviewAt), false, today, warnDays, m) : null;
  // Ett indraget dokument går bara att läsa, tills det tas tillbaka.
  const withdrawn = doc.withdrawnAt !== null;
  const write = canWrite(user.role) && !withdrawn;
  // Nivån Utökad: en ny version är ett utkast tills en annan ansvarig har godkänt den.
  const extended = isExtended(user, "documents");
  const pending = doc.versions.find(isUpcoming);
  const scheduled = !!pending && isScheduled(pending);
  // Versionen som ska läsas och kvitteras.
  const toRead = scheduled ? pending : current;
  const mayRead = readers.chosen.length === 0 || readers.chosen.includes(user.id);
  const myDraft = !!pending && pending.createdById === user.id;
  // Tidpunkter (underskrift, kvittens, uppladdning) visas som dagen i svensk tid, inte i UTC.
  const signLine = (s: { role: string; name: string; signedAt: Date }) => fmt(s.role === "author" ? m.signedAuthor : m.signedApprover, { name: s.name, day: dayKey(s.signedAt) });
  // Uppladdning är ett val per företag. En fil som redan finns visas även när uppladdningen är avstängd.
  const store = user.fileUpload && !user.isDemo ? fileStore() : null;
  const c = { save: core.common.save, cancel: core.common.cancel, add: core.common.add, remove: core.common.remove, saved: core.settings.saved };
  const facts: [string, string][] = [
    [m.code, doc.code],
    [m.area, doc.area.name],
    [m.type, doc.type.name],
    [m.owner, doc.owner?.name ?? m.noOwner],
    [m.location, doc.location || "–"],
    ...(doc.external ? ([[m.issuer, doc.issuer || "–"]] as [string, string][]) : []),
  ];
  const summary = current && status ? `${fmt(m.versionOf, { code: doc.code, v: current.version })} · ${fmt(m.reviewOn, { date: toIso(current.reviewAt) })}` : doc.code;

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={doc.title} summary={summary}>
        <Link href="/documents" className="btn-on-fade">{m.back}</Link>
      </Hero>

      {/* Nivån Utökad: en utskrift är en okontrollerad kopia. Syns bara på papper. */}
      {extended && (
        <p className="print-only rounded-2xl border border-line p-3 text-sm">
          <strong>{m.uncontrolled}.</strong> {doc.code}{current ? ` · ${m.version.toLowerCase()} ${current.version}` : ""}. {fmt(m.uncontrolledLine, { date: today })}
        </p>
      )}

      {withdrawn && (
        <section aria-labelledby="doc-withdrawn-title" className="card flex flex-col gap-2 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="doc-withdrawn-title" className="h2">{m.statusWithdrawn}</h2>
            <Chip tone="neutral">{m.statusWithdrawn}</Chip>
          </div>
          <p>{fmt(m.withdrawnBanner, { date: toIso(doc.withdrawnAt!), name: doc.withdrawnByName || "–" })} {keepUntil(toIso(doc.withdrawnAt!), keep) && fmt(m.withdrawnKeep, { date: keepUntil(toIso(doc.withdrawnAt!), keep)! })}</p>
          <p className="break-words whitespace-pre-line text-muted">{fmt(m.withdrawnReasonLine, { reason: doc.withdrawReason || "–" })}</p>
          {isAdmin(user.role) && <div className="no-print pt-2"><RestoreButton m={m} id={doc.id} /></div>}
        </section>
      )}

      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="doc-details" className="card flex min-w-0 flex-[999_1_420px] flex-col gap-4 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="doc-details" className="h2">{m.details}</h2>
            {doc.external && <Chip tone="info">{m.externalChip}</Chip>}
          </div>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
            {facts.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="min-w-0 font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
          {write && (
            <details className="no-print rounded-2xl bg-surface-2 px-4">
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.edit}</summary>
              <div className="pb-4">
                <EditDocumentForm m={m} c={c} id={doc.id} areas={areas} types={types} people={people} canExternal={extended && isAdmin(user.role)} doc={{ code: doc.code, title: doc.title, areaId: doc.areaId, typeId: doc.typeId, ownerId: doc.ownerId, location: doc.location, external: doc.external, issuer: doc.issuer }} />
              </div>
            </details>
          )}
        </section>

        {current && status && !withdrawn && (
          <section aria-labelledby="doc-current" className="bg-soft-card flex min-w-0 flex-[1_1_280px] flex-col gap-3 rounded-2xl p-6">
            <h2 id="doc-current" className="h2 text-brand-deep">{m.currentVersion}</h2>
            <p className="text-[40px] leading-[44px] font-bold text-brand-deep">{current.version}</p>
            <div><Chip tone={status.tone}>{status.label}</Chip></div>
            <p className="text-sm text-muted">
              {status.kind === "late" ? fmt(m.lateDays, { n: -status.days }) : fmt(m.daysLeft, { n: status.days })} · {fmt(m.reviewOn, { date: toIso(current.reviewAt) })}
            </p>
            <p className="text-sm text-muted">{m.signedAt} {toIso(current.signedAt)} · {m.validFor.toLowerCase()} {monthsLabel(current.validMonths, m)}</p>
            {current.signatures.length > 0 && (
              <ul aria-label={m.signatures} className="flex flex-col text-sm text-muted">
                {current.signatures.map((s) => <li key={s.role}>{signLine(s)}</li>)}
              </ul>
            )}
          </section>
        )}
      </div>

      {pending && (
        <section aria-labelledby="doc-pending-title" className="card flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="doc-pending-title" className="h2">{m.pendingTitle}</h2>
            <Chip tone={pending.stage === "review" ? "warn" : scheduled ? "ok" : "neutral"}>{stageLabel(pending.stage, m)}</Chip>
          </div>
          <p className="max-w-[75ch] text-muted">{scheduled ? `${fmt(m.scheduledLead, { date: toIso(pending.signedAt) })}${current ? ` ${fmt(m.scheduledUntil, { v: current.version })}` : ""}` : m.pendingLead}</p>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
            <div className="contents"><dt className="text-sm text-muted">{m.version}</dt><dd className="font-medium">{pending.version} · {m.validFor.toLowerCase()} {monthsLabel(pending.validMonths, m)}</dd></div>
            <div className="contents"><dt className="text-sm text-muted">{m.validFrom}</dt><dd className="id font-medium">{toIso(pending.signedAt)}</dd></div>
            <div className="contents"><dt className="text-sm text-muted">{m.reason}</dt><dd className="min-w-0 font-medium break-words whitespace-pre-line">{pending.reason || "–"}</dd></div>
            <div className="contents"><dt className="text-sm text-muted">{m.changes}</dt><dd className="min-w-0 font-medium break-words whitespace-pre-line">{pending.changes || "–"}</dd></div>
          </dl>
          <p className="text-sm text-muted">
            {fmt(m.writtenBy, { name: pending.createdBy?.name ?? "–" })}
            {pending.submittedAt && <> · {fmt(m.submittedOn, { day: dayKey(pending.submittedAt) })}</>}
          </p>
          {pending.signatures.length > 0 && (
            <ul aria-label={m.signatures} className="flex flex-col text-sm text-muted">
              {pending.signatures.map((s) => <li key={s.role}>{signLine(s)}</li>)}
            </ul>
          )}
          {pending.returnNote && <p role="note" className="rounded-2xl bg-surface-2 px-4 py-3 font-semibold">{fmt(m.returnedLine, { note: pending.returnNote })}</p>}

          {(pending.file || store) && (
            <div className="flex flex-col gap-2 border-t border-line pt-4">
              <h3 className="font-semibold">{m.fileTitle}</h3>
              {pending.file ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <a href={`/documents/file/${pending.file.id}`} className="btn-secondary">{m.fileDownload}</a>
                  <span className="text-sm text-muted">{fmt(m.fileLine, { name: pending.file.name, size: fileSizeText(pending.file.size, user.lang), by: pending.file.uploadedByName || "–", day: dayKey(pending.file.createdAt) })}</span>
                  {write && pending.stage === "draft" && <RemoveFile m={m} id={pending.file.id} />}
                </div>
              ) : write && store && pending.stage === "draft" ? (
                <div className="no-print max-w-xl"><FileUpload m={m} versionId={pending.id} version={pending.version} prefix={prefixFor(user.unitId, ownerOf(pending.id))} store={store} /></div>
              ) : (
                <p className="text-sm text-muted">{m.fileNone}</p>
              )}
            </div>
          )}

          {extended && pending.stage === "draft" && myDraft && write && (
            <div className="no-print flex flex-col gap-4 border-t border-line pt-4">
              <details className="rounded-2xl bg-surface-2 px-4">
                <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.draftEdit}</summary>
                <DraftForm m={m} saved={c.saved} id={pending.id} mode="edit" today={today} defaults={{ version: pending.version, validMonths: pending.validMonths, reason: pending.reason, changes: pending.changes, validFrom: toIso(pending.signedAt) < today ? today : toIso(pending.signedAt) }} />
              </details>
              <SignForm m={m} id={pending.id} mode="submit" demo={user.isDemo} />
              {admins < 2 && isAdmin(user.role) && <p className="text-sm text-muted">{m.approveNoOther}</p>}
            </div>
          )}
          {extended && pending.stage === "review" && (
            <div className="no-print flex flex-col gap-4 border-t border-line pt-4">
              {canApprove({ id: user.id, isAdmin: isAdmin(user.role) }, pending) ? (
                <>
                  <SignForm m={m} id={pending.id} mode="approve" demo={user.isDemo} />
                  <details className="rounded-2xl bg-surface-2 px-4">
                    <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.returnTitle}</summary>
                    <ReturnForm m={m} id={pending.id} />
                  </details>
                </>
              ) : (
                <p className="text-muted">{myDraft ? m.approveOwn : m.approveNeedsAdmin}</p>
              )}
            </div>
          )}
          {write && (scheduled ? isAdmin(user.role) : myDraft || isAdmin(user.role)) && <div className="no-print"><WithdrawButton m={m} id={pending.id} scheduled={scheduled} /></div>}
        </section>
      )}

      {current && (current.file || store) && (
        <section aria-labelledby="doc-file-title" className="card flex flex-col gap-3 p-6">
          <h2 id="doc-file-title" className="h2">{m.fileTitle}</h2>
          {current.file ? (
            <>
              <p>{fmt(m.fileLine, { name: current.file.name, size: fileSizeText(current.file.size, user.lang), by: current.file.uploadedByName || "–", day: dayKey(current.file.createdAt) })}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {/* En vanlig länk: filen laddas ner, och ska inte hämtas i förväg. */}
                <a href={`/documents/file/${current.file.id}`} className="btn-secondary">{m.fileDownload}</a>
                {write && (!extended || (doc.external && isAdmin(user.role))) && <RemoveFile m={m} id={current.file.id} />}
              </div>
            </>
          ) : (
            <>
              <p className="text-muted">{m.fileNone}</p>
              {extended && !doc.external && write && store && <p className="max-w-[75ch] text-sm text-muted">{m.fileDraftOnly}</p>}
              {write && store && (!extended || doc.external) && <div className="no-print max-w-xl"><FileUpload m={m} versionId={current.id} version={current.version} prefix={prefixFor(user.unitId, ownerOf(current.id))} store={store} /></div>}
            </>
          )}
        </section>
      )}

      {toRead && !withdrawn && (acks || isAdmin(user.role)) && (
        <section aria-labelledby="doc-ack-title" className="card flex flex-col gap-3 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="doc-ack-title" className="h2">{m.ackTitle}</h2>
            {acks && <Chip tone={acks.users.done === acks.users.total ? "ok" : "warn"}>{fmt(m.ackCount, acks.users)}</Chip>}
          </div>
          {!acks ? (
            <p className="max-w-[75ch] text-muted">{m.ackOffLead}</p>
          ) : (
            <>
              <p className="text-muted">{scheduled ? fmt(m.ackLeadBefore, { v: toRead.version, date: toIso(toRead.signedAt) }) : fmt(m.ackLead, { v: toRead.version })}</p>
              <p className="text-sm text-muted">{readers.chosen.length === 0 ? m.readersLineAll : fmt(m.readersLineSome, { names: readers.people.filter((p) => readers.chosen.includes(p.id)).map((p) => p.name).join(", ") })}</p>
              {reads && (mine ? <p className="font-semibold text-ok">{fmt(m.ackMineDone, { v: toRead.version, day: dayKey(mine.createdAt) })}</p> : mayRead && <div className="no-print"><AckButton m={m} id={doc.id} version={toRead.version} /></div>)}
              <div className="grid gap-4 border-t border-line pt-4 md:grid-cols-2">
                <div>
                  <h3 className="font-semibold">{m.ackDone}</h3>
                  {acks.done.length === 0 ? (
                    <p className="text-sm text-muted">{m.ackNone}</p>
                  ) : (
                    <ul className="flex flex-col">
                      {acks.done.map((a) => (
                        <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-3 py-1">
                          <span>{a.name} <span className="text-sm text-muted">{a.how === "paper" ? fmt(m.ackPaper, { day: dayKey(a.at) }) : fmt(m.ackLine, { day: dayKey(a.at) })}</span></span>
                          {a.how === "paper" && isAdmin(user.role) && <span className="no-print"><RemoveAck m={m} id={a.id} name={a.name} /></span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h3 className="font-semibold">{m.ackMissing}</h3>
                  {acks.missing.length === 0 ? <p className="text-sm text-muted">{m.ackAll}</p> : <ul className="flex flex-col">{acks.missing.map((n) => <li key={n} className="py-1">{n}</li>)}</ul>}
                </div>
              </div>
              {write && (
                <details className="no-print rounded-2xl bg-surface-2 px-4">
                  <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {m.ackAddTitle}</summary>
                  <PaperAckForm m={m} id={doc.id} />
                </details>
              )}
            </>
          )}
          {extended && acks && isAdmin(user.role) && (
            <details className="no-print rounded-2xl bg-surface-2 px-4">
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.readersTitle}</summary>
              <ReadersForm m={m} save={c.save} saved={c.saved} id={doc.id} people={readers.people} chosen={readers.chosen} />
            </details>
          )}
          {isAdmin(user.role) && <div className="no-print"><MustReadSwitch m={m} id={doc.id} on={doc.mustRead} /></div>}
        </section>
      )}

      {write && extended && !doc.external && !pending && (
        <section className="no-print card flex flex-col p-6">
          <details>
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {m.proposeTitle}</summary>
            <DraftForm m={m} saved={c.saved} id={doc.id} mode="new" today={today} defaults={{ version: current ? nextVersion(current.version) : "1", validMonths: current?.validMonths ?? 12, reason: "", changes: "", validFrom: today }} />
          </details>
        </section>
      )}

      {write && current && (!extended || (doc.external && isAdmin(user.role))) && (
        <section className="no-print card flex flex-col p-6">
          {extended && <p className="pb-2 text-sm text-muted">{m.externalVersionNote}</p>}
          <details>
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {m.registerVersion}</summary>
            <VersionForm m={m} c={c} id={doc.id} mode="add" defaults={{ version: nextVersion(current.version), signedAt: today, validMonths: current.validMonths }} />
          </details>
          <details className="border-t border-line">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.correct}</summary>
            <VersionForm m={m} c={c} id={doc.id} mode="correct" defaults={{ version: current.version, signedAt: toIso(current.signedAt), validMonths: current.validMonths }} />
          </details>
        </section>
      )}

      <section aria-labelledby="doc-history" className="card flex flex-col gap-4 p-6">
        <h2 id="doc-history" className="h2">{m.history}</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-sm leading-5">
            <thead>
              <tr className="bg-fade-soft text-left text-brand-deep">
                <th className="rounded-l-xl px-3 py-2.5 font-semibold">{m.version}</th>
                <th className="px-3 py-2.5 font-semibold">{m.signedAt}</th>
                <th className="px-3 py-2.5 font-semibold">{m.validFor}</th>
                <th className="px-3 py-2.5 font-semibold">{m.colReview}</th>
                <th className="px-3 py-2.5 font-semibold">{m.colStatus}</th>
                <th className="rounded-r-xl px-3 py-2.5 font-semibold">{m.fileOlder}</th>
              </tr>
            </thead>
            <tbody>
              {doc.versions.filter((v) => !isUpcoming(v)).map((v) => {
                const s = docStatus(toIso(v.reviewAt), !!v.obsoleteAt, today, warnDays, m);
                return (
                  <tr key={v.id} className="border-t border-line first:border-t-0">
                    <td className="px-3 py-3 font-semibold">{v.version}</td>
                    <td className="id px-3 py-3">{toIso(v.signedAt)}</td>
                    <td className="px-3 py-3">{monthsLabel(v.validMonths, m)}</td>
                    <td className="id px-3 py-3">
                      {v.obsoleteAt ? fmt(m.obsoleteSince, { date: toIso(v.obsoleteAt) }) : toIso(v.reviewAt)}
                      {v.obsoleteAt && keepUntil(toIso(v.obsoleteAt), keep) && <small className="block text-xs text-muted">{fmt(m.keepUntil, { date: keepUntil(toIso(v.obsoleteAt), keep)! })}</small>}
                    </td>
                    <td className="px-3 py-3"><Chip tone={s.tone}>{s.label}</Chip></td>
                    <td className="px-3 py-3">{v.file ? <a href={`/documents/file/${v.file.id}`} className="font-semibold text-brand-text underline">{v.file.name}</a> : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {isAdmin(user.role) && (
        <section className="no-print card p-6">
          {extended && !withdrawn && !pending && (
            <details className="border-b border-line">
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">{m.withdrawTitle}</summary>
              <WithdrawDocForm m={m} id={doc.id} demo={user.isDemo} />
            </details>
          )}
          <details>
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-danger">{m.remove}</summary>
            <DeleteForm m={m} id={doc.id} code={doc.code} />
          </details>
        </section>
      )}
    </>
  );
}
