import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { requireUser } from "@/core/auth";
import { prisma } from "@/core/db";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { logoUrl } from "@/core/logo";
import { availableModules, enabledModules } from "@/core/modules";
import { canReadLog, isAdmin, ROLES } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { MODULES } from "@/modules/registry";
import { warnDaysFor } from "@/core/unit-store";
import { ActiveToggle, CompanyForm, InviteForm, ReinviteButton, WarnDaysForm } from "./forms";
import { LogoForm } from "./logo-form";
import { ThemeForm } from "./theme-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).m.settings.title };
}

/** Inställningar: det egna kontot, och för den ansvariga företaget, modulerna, loggen och användarna. */
export default async function SettingsPage() {
  const user = await requireUser();
  const { m, lang } = await getT();
  const s = m.settings;
  const admin = isAdmin(user.role);
  const users = admin
    ? await withUnit(user.unitId, () =>
        prisma.user.findMany({ select: { id: true, name: true, role: true, active: true, account: { select: { email: true, passwordHash: true } } }, orderBy: [{ active: "desc" }, { name: "asc" }] }),
      )
    : [];
  const warnDays = admin ? await warnDaysFor(user.unitId) : 0;
  // Platser med QR-kod finns när någon påslagen modul har något att göra på en plats.
  const usesPlaces = admin && enabledModules(MODULES, user).some((mod) => mod.place);
  const placeCount = usesPlaces ? await withUnit(user.unitId, () => prisma.place.count({ where: { active: true } })) : 0;
  const available = availableModules(MODULES, user).length;
  const on = enabledModules(MODULES, user).length;
  const roles = ROLES.map((r) => ({ value: r, label: `${m.roles[r]} (${m.roleHelp[r]})` }));

  return (
    <>
      <Hero eyebrow={user.companyName} title={s.title} />

      <section aria-labelledby="you" className="card flex flex-col gap-3 p-6">
        <h2 id="you" className="h2">{s.you}</h2>
        <p>{fmt(s.loggedInAs, { name: user.name, role: m.roles[user.role] })}</p>
        <p className="id text-muted">{user.email}</p>
        <form action="/logout" method="post">
          <button type="submit" className="btn-secondary">{m.nav.logout}</button>
        </form>
      </section>

      {admin && (
        <section aria-labelledby="company" className="card flex flex-col gap-4 p-6">
          <h2 id="company" className="h2">{s.company}</h2>
          <CompanyForm s={s} save={m.common.save} name={user.companyName} unitName={user.unitName} language={user.lang === "en" ? "EN" : "SV"} />
        </section>
      )}

      {admin && (
        <section aria-labelledby="warn" className="card flex flex-col gap-3 p-6">
          <h2 id="warn" className="h2">{s.warnTitle}</h2>
          <WarnDaysForm s={s} warnDays={warnDays} />
        </section>
      )}

      {admin && (
        <section aria-labelledby="look" className="card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-1">
            <h2 id="look" className="h2">{s.look}</h2>
            <p className="max-w-[62ch] text-sm leading-5 text-muted">{s.lookLead}</p>
          </div>
          <ThemeForm s={s} lang={lang} current={user.theme} />
          <LogoForm s={s} logo={logoUrl(user.logoAt)} company={user.companyName} />
        </section>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {admin && (
          <section aria-labelledby="modules" className="card flex flex-col items-start gap-3 p-6">
            <h2 id="modules" className="h2">{s.modules}</h2>
            <p className="text-muted">{available ? fmt(s.modulesText, { n: on, total: available }) : s.modulesNone}</p>
            <Link href="/settings/modules" className="btn-secondary mt-auto">{s.openModules}</Link>
          </section>
        )}
        {usesPlaces && (
          <section aria-labelledby="places" className="card flex flex-col items-start gap-3 p-6">
            <h2 id="places" className="h2">{s.places}</h2>
            <p className="text-muted">{placeCount ? fmt(s.placesText, { n: placeCount }) : s.placesNone}</p>
            <Link href="/settings/places" className="btn-secondary mt-auto">{s.openPlaces}</Link>
          </section>
        )}
        {canReadLog(user.role) && (
          <section aria-labelledby="log" className="card flex flex-col items-start gap-3 p-6">
            <h2 id="log" className="h2">{s.log}</h2>
            <p className="text-muted">{s.logText}</p>
            <Link href="/log" className="btn-secondary mt-auto">{s.openLog}</Link>
          </section>
        )}
      </div>

      {admin && (
        <section aria-labelledby="users" className="card flex flex-col gap-4 p-6">
          <h2 id="users" className="h2">{s.users}</h2>
          <ul className="flex flex-col divide-y divide-line">
            {users.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
                  <span className="font-semibold">{u.name}</span>
                  <span className="id break-all text-muted">{u.account.email}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Chip tone="neutral">{m.roles[u.role]}</Chip>
                  {!u.active && <Chip tone="danger">{s.inactive}</Chip>}
                  {u.active && u.account.passwordHash === "" && <Chip tone="warn">{s.noPassword}</Chip>}
                </div>
                <div className="flex basis-full flex-wrap items-start gap-x-5 sm:basis-auto">
                  {u.active && u.account.passwordHash === "" && <ReinviteButton userId={u.id} s={s} />}
                  {u.id !== user.id && <ActiveToggle userId={u.id} active={u.active} s={s} />}
                </div>
              </li>
            ))}
          </ul>
          <details className="rounded-2xl bg-surface-2 px-4">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {s.invite}</summary>
            <div className="pb-4">
              <InviteForm s={s} roles={roles} />
            </div>
          </details>
        </section>
      )}
    </>
  );
}
