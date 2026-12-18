import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/app/chip";
import { Fold } from "@/components/app/fold";
import { Hero } from "@/components/app/hero";
import { fromIso, toIso, todayIso } from "@/core/dates";
import { fileSizeText } from "@/core/file-rules";
import { fileStore } from "@/core/files";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { canWrite, isAdmin } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { equipmentContent } from "@/modules/equipment/content-for";
import { messages } from "@/modules/equipment/messages";
import { everyOf, everyText, recordSourceKey } from "@/modules/equipment/rules";
import { loadChoices, loadEquipment, recordActions, warnDaysFor } from "@/modules/equipment/store";
import { requireModule } from "@/modules/guard";
import { linkedTo } from "@/modules/hook-registry";
import { ActiveButton, CheckActiveButton, CheckForm, EquipmentForm, RecordFileUpload, RecordForm, RemoveRecordButton, RemoveRecordFile, UploadOnButton, type Files } from "../parts";
import { StatusChip, statusLine } from "@/modules/equipment/status";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].title };
}

/** En utrustning: uppgifterna, det som görs regelbundet med läge och historik, och det andra moduler har om den. */
export default async function EquipmentItemPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireModule("equipment");
  const { id } = await params;
  const { lang } = await getT();
  const m = messages[lang];
  const now = new Date();
  const today = todayIso(now);
  const admin = isAdmin(user.role);
  const write = canWrite(user.role);
  const { data, choices, actions, linked } = await withUnit(user.unitId, async () => ({
    data: await loadEquipment(await warnDaysFor(user.unitId)),
    choices: admin ? await loadChoices() : { users: [], places: [] },
    actions: await recordActions(),
    linked: await linkedTo(user, "equipment", lang),
  }));
  const item = data.list.find((e) => e.id === id);
  if (!item) notFound();
  const day = (d: Date) => formatDay(fromIso(toIso(d)), now, lang);
  const blocked = item.active && item.blocking.length > 0;
  const about = linked.map((l) => ({ ...l, rows: l.rows.filter((r) => r.subjectId === item.id) }));
  const taken = new Set(item.checks.map((c) => c.name.toLowerCase()));
  const suggestions = equipmentContent(user.pack).checks.map((c) => ({ name: c.name[lang], blocks: c.blocks ?? false })).filter((s) => !taken.has(s.name.toLowerCase()));
  // Uppladdning av filer (docs/utrustning.md): bara när företaget har slagit på det, och aldrig i demon.
  const store = fileStore();
  const files: Files | undefined = write && user.fileUpload && !user.isDemo && store ? { prefix: `${user.unitId}/utrustning/`, store } : undefined;

  return (
    <>
      <Hero eyebrow={m.title} title={item.label} summary={blocked ? m.blockedLong : item.active ? (item.checks.length ? m.mayUse : m.noChecks) : m.inactive}>
        <Link href="/equipment" className="btn-on-fade">{m.back}</Link>
      </Hero>

      {blocked && (
        <section aria-labelledby="equipment-blocked-title" className="flex flex-col gap-2 rounded-2xl bg-danger-bg p-6">
          <h2 id="equipment-blocked-title" className="h2 text-danger">{m.blockedLong}</h2>
          <ul className="flex flex-col gap-1">
            {item.blocking.map((c) => <li key={c.id}>{fmt(m.rowLine, { check: c.name, text: statusLine(c.state, c.latest ? toIso(c.latest.doneAt) : null, m, now, lang) })}</li>)}
          </ul>
        </section>
      )}

      {!item.active && (
        <section className="bg-soft-card flex flex-col gap-3 rounded-2xl p-6">
          <p><Chip tone="neutral">{m.inactive}</Chip></p>
          <p className="text-sm">{m.inactiveHelp}</p>
          {admin && <ActiveButton id={item.id} active label={m.setActive} />}
        </section>
      )}

      <section aria-labelledby="equipment-checks-title" className="card flex flex-col gap-3 p-6">
        <h2 id="equipment-checks-title" className="h2">{m.checksTitle}</h2>
        <p className="text-sm text-muted">{m.checksLead}</p>
        {item.checks.length === 0 ? (
          <p className="text-muted">{m.noChecks}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {item.checks.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <b className="min-w-0 font-semibold">{c.name}</b>
                  <StatusChip kind={c.state.kind} m={m} />
                  {c.blocks && <Chip tone="info">{m.blocksChip}</Chip>}
                </div>
                <p className="text-sm">{statusLine(c.state, c.latest ? toIso(c.latest.doneAt) : null, m, now, lang)} <span className="text-muted">{everyText(c.months, c.every, m)}.</span></p>
                {write && item.active && (
                  <Fold small summary={m.register}>
                    <RecordForm m={m} checkId={c.id} today={today} files={files} />
                  </Fold>
                )}
                {c.records.length > 0 && (
                  <details className="rounded-2xl bg-surface-2 px-4">
                    <summary className="flex min-h-12 cursor-pointer items-center text-sm font-semibold text-brand-text">{m.history} ({c.records.length})</summary>
                    <ul className="flex flex-col divide-y divide-line pb-3 text-sm">
                      {c.records.map((r) => {
                        const action = actions.get(recordSourceKey(r.id));
                        return (
                          <li key={r.id} className="flex flex-col gap-1 py-3 first:pt-0">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <b className="font-semibold">{day(r.doneAt)}</b>
                              <Chip tone={r.result === "failed" ? "danger" : "ok"}>{r.result === "failed" ? m.resultFailed : m.resultOk}</Chip>
                            </div>
                            {r.note && <p className="whitespace-pre-line">{r.note}</p>}
                            {r.location && <p className="break-words text-muted">{fmt(m.locationLine, { where: r.location })}</p>}
                            {r.file && (
                              <div className="flex flex-wrap items-center gap-x-4">
                                <a href={`/equipment/file/${r.file.id}`} download className="flex min-h-12 items-center font-semibold text-brand-text underline">{fmt(m.fileDownload, { name: r.file.name })}</a>
                                <span className="text-[13px] text-muted">{fileSizeText(r.file.size, lang)}</span>
                                {admin && <RemoveRecordFile m={m} id={r.file.id} />}
                              </div>
                            )}
                            {!r.file && files && item.active && (
                              <Fold small summary={m.fileAttach}>
                                <RecordFileUpload m={m} recordId={r.id} files={files} />
                              </Fold>
                            )}
                            {action && <Link href={`/plan#a-${action.id}`} className="self-start font-semibold text-brand-text underline">{fmt(m.becameAction, { title: action.title })}</Link>}
                            <p className="text-[13px] text-muted">{fmt(m.recordBy, { name: r.doneByName || m.someone })}</p>
                            {admin && <RemoveRecordButton m={m} id={r.id} />}
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                )}
                {admin && item.active && (
                  <Fold small summary={m.editCheck}>
                    <CheckForm m={m} equipmentId={item.id} today={today} check={{ id: c.id, name: c.name, months: c.months, every: everyOf(c.every), blocks: c.blocks }} />
                    <CheckActiveButton id={c.id} active={false} label={m.checkOff} />
                  </Fold>
                )}
              </li>
            ))}
          </ul>
        )}
        {admin && item.active && (
          <Fold small summary={`+ ${m.newCheck}`} startOpen={item.checks.length === 0}>
            <CheckForm m={m} equipmentId={item.id} today={today} suggestions={suggestions} />
          </Fold>
        )}
        {admin && item.active && !user.fileUpload && !user.isDemo && store && (
          <div className="flex flex-col gap-2 rounded-2xl bg-surface-2 p-4">
            <p className="text-sm">{m.uploadOffLead}</p>
            <UploadOnButton m={m} />
          </div>
        )}
        {admin && item.retired.length > 0 && (
          <div className="flex flex-col gap-1 text-sm">
            <p className="font-semibold">{m.retired}</p>
            <ul className="flex flex-col">
              {item.retired.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-x-3">
                  <span>{c.name}</span>
                  <CheckActiveButton id={c.id} active label={m.checkOn} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="equipment-details-title" className="card flex min-w-0 flex-col gap-3 p-6">
        <h2 id="equipment-details-title" className="h2">{m.details}</h2>
        {item.place && <p>{fmt(m.placeLine, { place: item.place.name })}</p>}
        {item.owner && <p>{fmt(m.ownerLine, { name: item.owner.name })}</p>}
        {item.maker && <p>{fmt(m.makerLine, { v: item.maker })}</p>}
        {item.model && <p>{fmt(m.modelLine, { v: item.model })}</p>}
        {item.serial && <p>{fmt(m.serialLine, { v: item.serial })}</p>}
        {item.note && <p className="text-sm whitespace-pre-line">{item.note}</p>}
        {!item.place && !item.owner && !item.note && !item.maker && !item.model && !item.serial && <p className="text-muted">{m.noDetails}</p>}
        {admin && item.active && (
          <>
            <Fold small summary={m.edit}>
              <EquipmentForm m={m} users={choices.users} places={choices.places} equipment={{ id: item.id, name: item.name, tag: item.tag, placeId: item.placeId ?? "", ownerId: item.ownerId ?? "", note: item.note, maker: item.maker, model: item.model, serial: item.serial }} />
            </Fold>
            <ActiveButton id={item.id} active={false} label={m.setInactive} />
            <p className="text-[13px] text-muted">{m.inactiveHelp}</p>
          </>
        )}
      </section>

      {/* Det andra påslagna moduler har om utrustningen, t.ex. avvikelserna. Är ingen på finns delen inte. */}
      {about.map((l) => (
        <section key={l.key} aria-labelledby={`equipment-${l.key}-title`} className="card flex flex-col gap-3 p-6">
          <h2 id={`equipment-${l.key}-title`} className="h2">{l.title}</h2>
          {l.rows.length === 0 ? (
            <p className="text-muted">{l.empty}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {l.rows.slice(0, 20).map((r) => (
                <li key={r.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Link href={r.href} className="flex min-h-12 items-center font-semibold text-brand-text underline">{r.title}</Link>
                    <Chip tone={r.open ? "brand" : "ok"}>{r.open ? m.linkedOpenChip : m.linkedClosedChip}</Chip>
                    <span className="text-sm text-muted">{formatDay(fromIso(r.day), now, lang)}</span>
                  </div>
                  <p className="text-sm">{r.detail}</p>
                </li>
              ))}
            </ul>
          )}
          {write && item.active && <Link href={l.add.href(item.id)} className="btn-secondary self-start">{l.add.label}</Link>}
        </section>
      ))}
    </>
  );
}
