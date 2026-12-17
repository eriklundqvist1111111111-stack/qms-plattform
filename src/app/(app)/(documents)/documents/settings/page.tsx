import { isExtended } from "@/core/levels";
import { fmt } from "@/core/i18n";
import { expired, keepYears } from "@/modules/documents/lifecycle";
import { KeepForm, PurgeButton } from "../approval-parts";
import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { prisma } from "@/core/db";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { messages } from "@/modules/documents/messages";
import { requireModule } from "@/modules/guard";
import { Chip } from "@/components/app/chip";
import { UploadSwitch } from "../file-parts";
import { AddNameForm, NameRow } from "../forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messages[(await getT()).lang].settingsTitle };
}

/** Områden och typer som dokumenten sorteras under. Bara den ansvariga. */
export default async function DocumentSettingsPage() {
  const user = await requireModule("documents", { admin: true });
  const { m: core } = await getT();
  const m = messages[user.lang];
  const { areas, types, keep, old } = await withUnit(user.unitId, async () => ({
    areas: await prisma.documentArea.findMany({ select: { id: true, name: true, _count: { select: { documents: true } } }, orderBy: { name: "asc" } }),
    types: await prisma.documentType.findMany({ select: { id: true, name: true, _count: { select: { documents: true } } }, orderBy: { name: "asc" } }),
    keep: await keepYears(),
    old: await expired(await keepYears()),
  }));
  const c = { save: core.common.save, cancel: core.common.cancel, add: core.common.add, remove: core.common.remove, saved: core.settings.saved };
  const lists = [
    { kind: "area" as const, title: m.areas, items: areas },
    { kind: "type" as const, title: m.types, items: types },
  ];
  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.settingsTitle} summary={m.settingsLead}>
        <Link href="/documents" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <div className="grid gap-6 md:grid-cols-2">
        {lists.map(({ kind, title, items }) => (
          <section key={kind} aria-labelledby={`list-${kind}`} className="card flex flex-col gap-3 p-6">
            <h2 id={`list-${kind}`} className="h2">{title}</h2>
            <ul className="flex flex-col divide-y divide-line">
              {items.map((it) => <NameRow key={it.id} m={m} c={c} kind={kind} item={{ id: it.id, name: it.name }} used={it._count.documents} />)}
            </ul>
            <AddNameForm m={m} c={c} kind={kind} />
          </section>
        ))}
      </div>

      <section aria-labelledby="upload-title" className="card flex flex-col gap-3 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="upload-title" className="h2">{m.uploadTitle}</h2>
          <Chip tone={user.fileUpload ? "ok" : "neutral"}>{user.fileUpload ? m.uploadOn : m.uploadOff}</Chip>
        </div>
        <p className="max-w-[75ch] text-muted">{m.uploadLead}</p>
        {user.fileUpload && <p className="text-sm text-muted">{m.uploadOffNote}</p>}
        <UploadSwitch m={m} on={user.fileUpload} />
      </section>

      {/* Nivån Utökad: hur länge gamla versioner och indragna dokument sparas, och det som får rensas. */}
      {isExtended(user, "documents") && (
        <section aria-labelledby="keep-title" className="card flex flex-col gap-4 p-6">
          <h2 id="keep-title" className="h2">{m.keepTitle}</h2>
          <p className="max-w-[75ch] text-muted">{m.keepLead}</p>
          <KeepForm m={m} save={c.save} saved={c.saved} years={keep} />
          {keep > 0 && (old.versions.length + old.documents.length === 0 ? (
            <p className="text-sm text-muted">{m.purgeNone}</p>
          ) : (
            <div className="flex flex-col gap-3 border-t border-line pt-4">
              <p className="font-semibold">{m.purgeLead}</p>
              <ul className="flex list-disc flex-col gap-1 pl-5">
                {old.documents.map((d) => <li key={d.id}>{fmt(m.purgeDocument, { code: d.code, title: d.title, date: d.until })}</li>)}
                {old.versions.map((v) => <li key={v.id}>{fmt(m.purgeVersion, { code: v.code, title: v.title, v: v.version, date: v.until })}</li>)}
              </ul>
              <PurgeButton m={m} />
            </div>
          ))}
        </section>
      )}
    </>
  );
}
