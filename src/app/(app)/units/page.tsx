import type { Metadata } from "next";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { unitsFor } from "@/core/accounts";
import { requireUser } from "@/core/auth";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { SwitchButton } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.units.switchTitle };
}

/** Byt enhet: personens egna enheter, med rollen på varje. Man arbetar på en enhet i taget. */
export default async function UnitsPage() {
  const user = await requireUser();
  const { m } = await getT();
  const u = m.units;
  const mine = user.readLinkUntil === null ? await unitsFor(user.accountId) : [];
  return (
    <>
      <Hero eyebrow={user.companyName} title={u.switchTitle} summary={u.switchLead} />
      <section aria-labelledby="units-title" className="card flex flex-col gap-3 p-6">
        <h2 id="units-title" className="h2">{u.listTitle}</h2>
        <ul className="flex flex-col divide-y divide-line">
          {mine.map((x) => (
            <li key={x.userId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 flex-col">
                <span className="font-semibold break-words">{x.unitName}</span>
                <span className="text-sm text-muted">{fmt(u.yourRole, { role: m.roles[x.role] })}</span>
              </div>
              {x.userId === user.id ? <Chip tone="brand">{u.here}</Chip> : <SwitchButton userId={x.userId} label={fmt(u.switchTo, { name: x.unitName })} primary />}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
