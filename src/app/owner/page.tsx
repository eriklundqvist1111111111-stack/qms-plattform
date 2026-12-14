import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Deco } from "@/components/app/deco";
import { Logo } from "@/components/logo";
import { listDemoRequests } from "@/core/demo-request-store";
import { requestStatus } from "@/core/demo-requests";
import { formatDay } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isOwner, ownerKey } from "@/core/owner";
import { AddForm, KeyForm, LockButton, RequestActions } from "./forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.owner.title, robots: { index: false } };
}

/** Ägarsidan (docs/demo.md): anmälningarna till demon. Öppnas med nyckeln i OWNER_KEY. */
export default async function OwnerPage() {
  const { m, lang } = await getT();
  const o = m.owner;
  const open = await isOwner();
  const now = new Date();
  const requests = open ? await listDemoRequests() : [];
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Deco />
      <main className={`relative mx-auto flex min-h-screen flex-col gap-6 px-5 py-8 ${open ? "max-w-3xl" : "max-w-sm justify-center"}`}>
        <div className="flex items-center justify-between gap-4">
          <Link href="/"><Logo name={m.app.short} /></Link>
          {open && <LockButton o={o} />}
        </div>
        {!ownerKey() ? (
          <p role="alert" className="glass rounded-[32px] p-6 font-semibold">{o.notSet}</p>
        ) : !open ? (
          <KeyForm o={o} />
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <h1 className="h1">{o.title}</h1>
              <p className="text-muted">{o.lead}</p>
            </div>
            <section aria-labelledby="requests" className="card flex flex-col gap-3 p-6">
              <h2 id="requests" className="h2">{o.requests}</h2>
              {requests.length === 0 ? (
                <p className="text-muted">{o.empty}</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {requests.map((r) => {
                    const status = requestStatus(r, now);
                    return (
                      <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                        <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
                          <span className="font-semibold">{r.name}</span>
                          <span className="text-sm">{r.company}</span>
                          <a href={`mailto:${r.email}`} className="id break-all text-brand-text underline">{r.email}</a>
                          <span className="text-[13px] text-muted">
                            {fmt(o.requested, { date: formatDay(r.createdAt, now, lang) })}
                            {status !== "new" && r.uses > 0 ? ` · ${fmt(o.opened, { n: r.uses })}` : ""}
                          </span>
                        </div>
                        <Chip tone={status === "new" ? "brand" : status === "active" ? "ok" : "neutral"}>
                          {status === "new" ? o.statusNew : status === "active" ? fmt(o.statusActive, { date: formatDay(r.expiresAt!, now, lang) }) : o.statusExpired}
                        </Chip>
                        <RequestActions o={o} remove={m.common.remove} id={r.id} hasLink={status !== "new"} />
                      </li>
                    );
                  })}
                </ul>
              )}
              <details className="rounded-2xl bg-surface-2 px-4">
                <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {o.addTitle}</summary>
                <AddForm o={o} s={m.start} add={m.common.add} />
              </details>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
