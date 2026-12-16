import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { companyUnits, unitsFor } from "@/core/accounts";
import { requireUser } from "@/core/auth";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { SwitchButton } from "../../units/parts";
import { AddUnitForm } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.units.title };
}

/** Företagets enheter (docs/grunden.md): alla enheter, den ansvarigas roll på varje, och en ny enhet. Bara ansvariga. */
export default async function SettingsUnitsPage() {
  const user = await requireUser({ admin: true });
  const { m } = await getT();
  const u = m.units;
  const [units, mine] = await Promise.all([companyUnits(user.companyId), unitsFor(user.accountId)]);
  return (
    <>
      <Hero eyebrow={m.nav.settings} title={u.title} summary={u.lead}>
        <Link href="/settings" className="btn-on-fade">{m.nav.settings}</Link>
      </Hero>

      <section aria-labelledby="units-list-title" className="card flex flex-col gap-3 p-6">
        <h2 id="units-list-title" className="h2">{u.listTitle}</h2>
        <ul className="flex flex-col divide-y divide-line">
          {units.map((x) => {
            const row = mine.find((r) => r.unitId === x.id);
            return (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-col">
                  <span className="font-semibold break-words">{x.name}</span>
                  <span className="text-sm text-muted">{fmt(u.people, { n: x.people })} {row ? fmt(u.yourRole, { role: m.roles[row.role] }) : u.noRole}</span>
                </div>
                {x.id === user.unitId ? <Chip tone="brand">{u.here}</Chip> : row ? <SwitchButton userId={row.userId} label={fmt(u.switchTo, { name: x.name })} /> : null}
              </li>
            );
          })}
        </ul>
        <p className="text-sm text-muted">{u.removeNote}</p>
      </section>

      <section aria-labelledby="units-add-title" className="card flex flex-col gap-3 p-6">
        <h2 id="units-add-title" className="h2">{u.addTitle}</h2>
        <p className="text-muted">{u.addLead}</p>
        <AddUnitForm u={u} />
      </section>
    </>
  );
}
