import type { Metadata } from "next";
import Link from "next/link";
import { Chip, type Tone } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { requireUser } from "@/core/auth";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { listReadLinks, READ_LINK_DEFAULT_DAYS, READ_LINK_MAX_DAYS, readLinkState, type ReadLinkState } from "@/core/read-links";
import { withUnit } from "@/core/scope";
import { LinkForm, RevokeButton } from "./forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.readLinks.title };
}

const TONE: Record<ReadLinkState, Tone> = { active: "ok", expired: "neutral", revoked: "neutral" };

/** Läslänkar (docs/grunden.md): den ansvariga skapar en länk till en revisor eller inspektör, och återkallar den. */
export default async function ReadLinksPage() {
  const user = await requireUser({ admin: true });
  const { m: all, lang } = await getT();
  const m = all.readLinks;
  const now = new Date();
  const links = await withUnit(user.unitId, listReadLinks);
  const label: Record<ReadLinkState, string> = { active: m.stActive, expired: m.stExpired, revoked: m.stRevoked };
  const day = (d: Date) => formatDay(d, now, lang);

  return (
    <>
      <Hero eyebrow={m.eyebrow} title={m.title}>
        <Link href="/settings" className="btn-on-fade">{m.back}</Link>
      </Hero>
      <p className="max-w-[70ch] text-muted">{m.lead}</p>

      <section aria-labelledby="link-new-title" className="card flex flex-col gap-3 p-6">
        <h2 id="link-new-title" className="h2">{m.new}</h2>
        <LinkForm m={m} days={READ_LINK_DEFAULT_DAYS} max={READ_LINK_MAX_DAYS} />
      </section>

      <section aria-labelledby="link-list-title" className="card flex flex-col gap-3 p-6">
        <h2 id="link-list-title" className="h2">{m.list}</h2>
        {links.length === 0 ? (
          <p className="text-muted">{m.none}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {links.map((l) => {
              const state = readLinkState(l, now);
              return (
                <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <b className="min-w-0 font-semibold break-words">{l.name}</b>
                      <Chip tone={TONE[state]}>{label[state]}</Chip>
                    </div>
                    <p className="text-sm">{fmt(m.until, { day: day(l.expiresAt) })} · {l.lastUsedAt ? fmt(m.used, { n: l.uses, day: day(l.lastUsedAt) }) : m.usedNever}</p>
                    <p className="text-[13px] text-muted">{fmt(m.by, { name: l.createdByName, day: day(l.createdAt) })}</p>
                  </div>
                  {state === "active" && <RevokeButton m={m} id={l.id} />}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
