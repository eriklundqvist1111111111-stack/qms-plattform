import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { unitsFor } from "@/core/accounts";
import { requireUser } from "@/core/auth";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { isAdmin } from "@/core/roles";
import { needsHelp, sortUnits, totals } from "@/core/units-overview";
import { unitStatus } from "@/packs/unit-status";
import { SwitchButton } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.units.allTitle };
}

/**
 * Alla enheter (docs/grunden.md): läget på var och en av personens enheter, de som behöver hjälp först, och
 * knappen för att byta dit. Varje enhet räknas med personens roll där, och bara enheter där hen har en roll
 * visas. Man arbetar på en enhet i taget.
 */
export default async function UnitsPage() {
  const user = await requireUser();
  const { m, lang } = await getT();
  const u = m.units;
  const now = new Date();
  const mine = user.readLinkUntil === null ? await unitsFor(user.accountId) : [];
  const units = sortUnits(await Promise.all(mine.map((row) => unitStatus(user, row, m, lang, now))));
  const sum = totals(units);
  return (
    <>
      <Hero eyebrow={user.companyName} title={units.length > 1 ? u.allTitle : u.switchTitle} summary={units.length > 1 ? fmt(u.allSummary, sum) : u.switchLead}>
        {units.length > 1 && <Link href="/units/report" className="btn-on-fade">{u.reportOpen}</Link>}
        {units.length > 1 && isAdmin(user.role) && <Link href="/units/share" className="btn-on-fade">{u.shareOpen}</Link>}
      </Hero>
      <section aria-labelledby="units-title" className="flex flex-col gap-4">
        <h2 id="units-title" className="sr-only">{u.listTitle}</h2>
        <ul className="flex flex-col gap-4">
          {units.map((x) => (
            <li key={x.unitId} className="card flex flex-col gap-3 p-6">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  <h3 className="h2 break-words">{x.name}</h3>
                  <Chip tone={needsHelp(x) ? "danger" : "ok"}>{needsHelp(x) ? u.needsHelp : u.inOrder}</Chip>
                </div>
                {x.userId === user.id ? <Chip tone="brand">{u.here}</Chip> : <SwitchButton userId={x.userId} label={fmt(u.switchTo, { name: x.name })} primary={needsHelp(x)} />}
              </div>
              <p className="text-sm text-muted">{fmt(u.yourRole, { role: m.roles[x.role as keyof typeof m.roles] })} {fmt(u.numbers, { urgent: x.urgent, late: x.late, open: x.open })} {x.guide ? fmt(u.guideLine, x.guide) : ""}</p>
              {x.todo.length > 0 && (
                <div>
                  <p className="text-sm font-semibold">{u.first}</p>
                  <ul className="flex list-disc flex-col gap-1 pt-1 pl-6">
                    {x.todo.map((t) => <li key={t.key}>{t.title}{t.urgent ? ` (${m.overview.urgent.toLowerCase()})` : ""}</li>)}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
