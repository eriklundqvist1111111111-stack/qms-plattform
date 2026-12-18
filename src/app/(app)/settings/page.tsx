import { TRASH_DAYS } from "@/core/trash";
import { trashFor } from "@/modules/hook-registry";
import type { Metadata } from "next";
import Link from "next/link";
import { Chip } from "@/components/app/chip";
import { Hero } from "@/components/app/hero";
import { companyUnits } from "@/core/accounts";
import { requireUser } from "@/core/auth";
import { prisma } from "@/core/db";
import { emailConfigured, recentEmails } from "@/core/email";
import { formatDay, formatStamp } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { MIN_PASSWORD_LENGTH } from "@/core/password";
import { logoUrl } from "@/core/logo";
import { availableModules, enabledModules } from "@/core/modules";
import { canReadLog, isAdmin, ROLES } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { MODULES } from "@/modules/registry";
import { warnDaysFor } from "@/core/unit-store";
import { ActiveToggle, ChangePasswordForm, CompanyForm, InviteForm, NotifyForm, PasswordLinkButton, ReinviteButton, RequireTwoStepSwitch, ResetTwoStepButton, WarnDaysForm } from "./forms";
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
        // En läslänks användare hör till länken och sköts där (Läslänkar), inte bland användarna.
        prisma.user.findMany({ where: { readLink: null }, select: { id: true, name: true, role: true, active: true, account: { select: { id: true, email: true, passwordHash: true, twoStepAt: true } } }, orderBy: [{ active: "desc" }, { name: "asc" }] }),
      )
    : [];
  const requireTwoStep = admin ? (await prisma.company.findUniqueOrThrow({ where: { id: user.companyId }, select: { requireTwoStep: true } })).requireTwoStep : false;
  const warnDays = admin ? await warnDaysFor(user.unitId) : 0;
  // Platser med QR-kod finns när någon påslagen modul har något att göra på en plats.
  const usesPlaces = admin && enabledModules(MODULES, user).some((mod) => mod.place);
  const placeCount = usesPlaces ? await withUnit(user.unitId, () => prisma.place.count({ where: { active: true } })) : 0;
  const accessChanges = Object.values(user.access).reduce((n, row) => n + Object.keys(row ?? {}).length, 0);
  const unitCount = admin ? (await companyUnits(user.companyId)).length : 1;
  const prefs = await withUnit(user.unitId, () => prisma.user.findFirstOrThrow({ where: { id: user.id }, select: { notifyReminders: true, notifyWeekly: true, notifyReports: true } }));
  const emails = admin ? await withUnit(user.unitId, () => recentEmails()) : [];
  const viaLink = user.readLinkUntil !== null;
  const now = new Date();
  const trashCount = admin ? (await withUnit(user.unitId, () => trashFor(user, lang))).reduce((n, l) => n + l.items.length, 0) : 0;
  const linkCount = admin ? await withUnit(user.unitId, () => prisma.readLink.count({ where: { revokedAt: null, expiresAt: { gt: now } } })) : 0;
  const mailTone = { SENT: "ok", SKIPPED: "neutral", FAILED: "danger" } as const;
  const mailLabel = { SENT: s.mailSent, SKIPPED: s.mailSkipped, FAILED: s.mailFailed } as const;
  const available = availableModules(MODULES, user).length;
  const on = enabledModules(MODULES, user).length;
  const roles = ROLES.map((r) => ({ value: r, label: `${m.roles[r]} (${m.roleHelp[r]})` }));

  return (
    <>
      <Hero eyebrow={user.companyName} title={s.title} />

      <section aria-labelledby="you" className="card flex flex-col gap-3 p-6">
        <h2 id="you" className="h2">{s.you}</h2>
        <p>{fmt(s.loggedInAs, { name: user.name, role: m.roles[user.role] })}</p>
        {/* En läslänk har ingen egen e-post: där står i stället hur länge länken gäller. */}
        {viaLink ? <p className="text-muted">{fmt(m.readLinks.youVia, { day: formatDay(new Date(user.readLinkUntil!), now, lang) })}</p> : <p className="id text-muted">{user.email}</p>}
        {!viaLink && !user.isDemo && (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold">{m.twoStep.title}</span>
            <Chip tone={user.twoStep ? "ok" : "neutral"}>{user.twoStep ? m.twoStep.statusOn : m.twoStep.statusOff}</Chip>
            <span className="basis-full text-sm text-muted">{m.twoStep.cardLead}</span>
            <Link href="/two-step" className="btn-secondary">{m.twoStep.open}</Link>
          </div>
        )}
        {!viaLink && !user.isDemo && (
          <details className="rounded-2xl bg-surface-2 px-4">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-brand-text">+ {s.passwordChange}</summary>
            <ChangePasswordForm s={s} labels={{ password: fmt(s.passwordNew, { n: MIN_PASSWORD_LENGTH }), again: m.invite.again }} />
          </details>
        )}
        <form action="/logout" method="post">
          <button type="submit" className="btn-secondary">{m.nav.logout}</button>
        </form>
      </section>

      {!viaLink && (
      <section aria-labelledby="notify" className="card flex flex-col gap-3 p-6">
        <div className="flex flex-col gap-1">
          <h2 id="notify" className="h2">{s.notifyTitle}</h2>
          <p className="text-sm text-muted">{fmt(s.notifyLead, { email: user.email })}</p>
        </div>
        <NotifyForm s={s} prefs={prefs} showReports={user.role === "ADMIN" || user.role === "SAFETY_REP"} />
        {admin && (
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <h3 className="text-[17px] leading-6 font-semibold">{s.mailLog}</h3>
            <p className="text-sm text-muted">{user.isDemo ? s.mailDemo : emailConfigured() ? s.mailLogLead : s.mailOff}</p>
            {emails.length === 0 ? (
              <p className="text-sm text-muted">{s.mailLogEmpty}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {emails.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                    <span className="min-w-0 flex-1 basis-56 text-sm break-words">{e.subject}</span>
                    <span className="id text-[13px] break-all text-muted">{e.to} · {formatStamp(e.createdAt)}</span>
                    <Chip tone={mailTone[e.status]}>{mailLabel[e.status]}</Chip>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
      )}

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
        {admin && (
          <section aria-labelledby="access" className="card flex flex-col items-start gap-3 p-6">
            <h2 id="access" className="h2">{m.access.card}</h2>
            <p className="text-muted">{accessChanges ? fmt(m.access.cardChanged, { n: accessChanges }) : m.access.cardDefault}</p>
            <Link href="/settings/access" className="btn-secondary mt-auto">{m.access.open}</Link>
          </section>
        )}
        {admin && (
          <section aria-labelledby="units" className="card flex flex-col items-start gap-3 p-6">
            <h2 id="units" className="h2">{m.units.card}</h2>
            <p className="text-muted">{unitCount > 1 ? fmt(m.units.cardMany, { n: unitCount }) : m.units.cardOne}</p>
            <Link href="/settings/units" className="btn-secondary mt-auto">{m.units.open}</Link>
          </section>
        )}
        {admin && !user.isDemo && (
          <section aria-labelledby="require-two-step" className="card flex flex-col items-start gap-3 p-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="require-two-step" className="h2">{m.twoStep.requireTitle}</h2>
              <Chip tone={requireTwoStep ? "ok" : "neutral"}>{requireTwoStep ? m.twoStep.requireOn : m.twoStep.requireOff}</Chip>
            </div>
            <p className="text-muted">{m.twoStep.requireLead}</p>
            {!requireTwoStep && !user.twoStep && <p className="text-sm font-semibold">{m.twoStep.requireFirst}</p>}
            <RequireTwoStepSwitch on={requireTwoStep} allowed={user.twoStep} t={m.twoStep} />
          </section>
        )}
        {usesPlaces && (
          <section aria-labelledby="places" className="card flex flex-col items-start gap-3 p-6">
            <h2 id="places" className="h2">{s.places}</h2>
            <p className="text-muted">{placeCount ? fmt(s.placesText, { n: placeCount }) : s.placesNone}</p>
            <Link href="/settings/places" className="btn-secondary mt-auto">{s.openPlaces}</Link>
          </section>
        )}
        {admin && (
          <section aria-labelledby="read-links" className="card flex flex-col items-start gap-3 p-6">
            <h2 id="read-links" className="h2">{m.readLinks.title}</h2>
            <p className="text-muted">{linkCount ? fmt(m.readLinks.settingsText, { n: linkCount }) : m.readLinks.settingsNone}</p>
            <Link href="/settings/links" className="btn-secondary mt-auto">{m.readLinks.open}</Link>
          </section>
        )}
        {admin && (
          <section aria-labelledby="trash" className="card flex flex-col items-start gap-3 p-6">
            <h2 id="trash" className="h2">{m.trash.title}</h2>
            <p className="text-muted">{trashCount ? fmt(m.trash.cardText, { n: trashCount, days: TRASH_DAYS }) : fmt(m.trash.cardNone, { days: TRASH_DAYS })}</p>
            <Link href="/settings/trash" className="btn-secondary mt-auto">{m.trash.open}</Link>
          </section>
        )}
        {admin && !user.isDemo && (
          <section aria-labelledby="export-all" className="card flex flex-col items-start gap-3 p-6">
            <h2 id="export-all" className="h2">{m.exportAll.title}</h2>
            <p className="text-muted">{m.exportAll.cardLead}</p>
            <Link href="/settings/export" className="btn-secondary mt-auto">{m.exportAll.open}</Link>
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
                  {u.account.twoStepAt && <Chip tone="ok">{m.twoStep.userOn}</Chip>}
                </div>
                <div className="flex basis-full flex-wrap items-start gap-x-5 sm:basis-auto">
                  {u.active && u.account.passwordHash === "" && <ReinviteButton userId={u.id} s={s} />}
                  {u.active && u.account.passwordHash !== "" && u.id !== user.id && !user.isDemo && <PasswordLinkButton userId={u.id} s={s} />}
                  {u.id !== user.id && u.account.twoStepAt && <ResetTwoStepButton userId={u.id} name={u.name} t={m.twoStep} />}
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
