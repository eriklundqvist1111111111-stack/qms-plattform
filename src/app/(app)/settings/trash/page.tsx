import type { Metadata } from "next";
import Link from "next/link";
import { Hero } from "@/components/app/hero";
import { requireUser } from "@/core/auth";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { withUnit } from "@/core/scope";
import { purgeAt, TRASH_DAYS } from "@/core/trash";
import { TRASH_PLAN, trashFor } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";
import { RestoreButton } from "./forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.trash.title };
}

/** Papperskorgen (docs/papperskorg.md): det som har tagits bort de senaste 30 dagarna, och knappen som lägger tillbaka det. */
export default async function TrashPage() {
  const user = await requireUser({ admin: true });
  const { m: all, lang } = await getT();
  const m = all.trash;
  const now = new Date();
  const lists = await withUnit(user.unitId, () => trashFor(user, lang));
  const day = (d: Date) => formatDay(d, now, lang);
  const heading = (key: string) => (key === TRASH_PLAN ? m.plan : (MODULES.find((mod) => mod.key === key)?.name[lang] ?? key));

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title}>
        <Link href="/settings" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <p className="max-w-[70ch] text-muted">{fmt(m.lead, { days: TRASH_DAYS })}</p>

      {lists.length === 0 && <p className="card p-6 text-muted">{m.none}</p>}
      {lists.map((l) => (
        <section key={l.key} aria-labelledby={`trash-${l.key}-title`} className="card flex flex-col gap-3 p-6">
          <h2 id={`trash-${l.key}-title`} className="h2">{heading(l.key)}</h2>
          <ul className="flex flex-col divide-y divide-line">
            {l.items.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
                  <b className="min-w-0 font-semibold break-words">{i.title}</b>
                  {i.detail && <p className="text-sm break-words">{i.detail}</p>}
                  <p className="text-[13px] text-muted">
                    {i.deletedByName ? fmt(m.removed, { day: day(i.deletedAt), name: i.deletedByName }) : fmt(m.removedNoName, { day: day(i.deletedAt) })} · {fmt(m.purges, { day: day(purgeAt(i.deletedAt)) })}
                  </p>
                </div>
                <RestoreButton kind={l.key} id={i.id} label={m.restore} name={fmt(m.restoreName, { title: i.title })} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
