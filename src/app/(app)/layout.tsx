import { cookies } from "next/headers";
import { Deco } from "@/components/app/deco";
import { MaxLengthHint } from "@/components/app/max-length-hint";
import { MENU_COOKIE, NAV_COOKIE } from "@/components/app/nav-cookies";
import { Sidebar, type NavItem } from "@/components/app/sidebar";
import { unitsFor } from "@/core/accounts";
import { requireUser } from "@/core/auth";
import { prisma } from "@/core/db";
import { toIso } from "@/core/dates";
import { DEMOS, demoForPack } from "@/core/demo";
import { formatDay, isOverdue } from "@/core/format";
import { fmt } from "@/core/i18n";
import { getT } from "@/core/i18n/server";
import { logoUrl } from "@/core/logo";
import { enabledModules, moduleMenu } from "@/core/modules";
import { canWrite } from "@/core/roles";
import { withUnit } from "@/core/scope";
import { canSee } from "@/core/access";
import { hooksFor } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";
import { guideAreas } from "@/packs/guide-for";

/**
 * Dokumenten och Året står först bland modulerna i menyn: de är kärnan i ett kvalitetssystem, och ska inte
 * hamna längst ner när många moduler är på. Resten står i registrets ordning.
 */
const MENU_FIRST = ["/documents", "/year"];
function menuFirst<T extends { href: string }>(items: T[]): T[] {
  return [...MENU_FIRST.flatMap((href) => items.filter((it) => it.href === href)), ...items.filter((it) => !MENU_FIRST.includes(it.href))];
}

/** Allt bakom inloggningen: glasmenyn till vänster (överst på smal skärm), formerna bakom och innehållet. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { m, lang } = await getT();
  // Siffran vid handlingsplanen: det som är försenat.
  const due = await withUnit(user.unitId, () => prisma.action.findMany({ where: { doneAt: null, dueDate: { not: null } }, select: { dueDate: true } }));
  const late = due.filter((a) => isOverdue(a.dueDate)).length;
  // Modulernas egna siffror, och sökfältet för den första modulen som har en sökning.
  const badges = Object.fromEntries(await Promise.all(hooksFor(user).map(async (a) => [`/${a.key}`, (await a.hooks.badge?.({ user: a.user, lang, now: new Date() })) ?? undefined] as const)));
  // Bara modulerna som rollen ser (docs/grunden.md, Behörighet per roll).
  const searchable = enabledModules(MODULES, user).find((mod) => mod.search && canSee(user.role, mod.key, user.access));
  const items: NavItem[] = [
    { href: "/overview", label: m.nav.overview, icon: "home" },
    { href: "/plan", label: m.nav.plan, icon: "list-checks", badge: late ? { count: late, label: m.nav.badgeLate, hot: true } : undefined },
    // Kom igång-guiden finns när företagets paket har frågor.
    ...(guideAreas(user).length > 0 ? [{ href: "/guide", label: m.nav.guide, icon: "compass" as const }] : []),
    ...menuFirst(moduleMenu(MODULES, user, lang).filter((it) => canSee(user.role, it.href.slice(1), user.access))).map((it) => ({ ...it, badge: badges[it.href] })),
    { href: "/help", label: m.nav.help, icon: "help" },
    { href: "/settings", label: m.nav.settings, icon: "settings" },
  ];
  // Den som har fler än en enhet ser enhetens namn som en länk till Byt enhet. Inte med en läslänk.
  const many = user.readLinkUntil === null && (await unitsFor(user.accountId)).length > 1;
  const initials = user.name.split(/\s+/).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join("");
  const jar = await cookies();
  const closed = jar.get(NAV_COOKIE)?.value === "closed";
  return (
    <div className="relative flex min-h-screen flex-col gap-4 overflow-x-clip p-4 md:flex-row md:items-start md:gap-6 md:p-6">
      <Deco />
      <Sidebar
        appName={m.app.short}
        company={user.companyName}
        logo={logoUrl(user.logoAt)}
        unit={user.unitName === user.companyName && !many ? null : user.unitName}
        switchUnit={many ? m.units.switchNav : null}
        items={items}
        search={searchable ? { action: `/${searchable.key}`, label: searchable.search![lang] } : null}
        user={{ name: user.name, role: m.roles[user.role], initials }}
        labels={{ menu: m.nav.menu, collapse: m.nav.collapse, expand: m.nav.expand, logout: m.nav.logout, openMenu: m.nav.openMenu, closeMenu: m.nav.closeMenu }}
        initialClosed={closed}
        menuPinned={jar.get(MENU_COOKIE)?.value === "open"}
      />
      <div className="relative flex min-w-0 flex-1 flex-col gap-4 md:gap-6 md:px-2 md:pb-6">
        {user.isDemo && (
          <p className="no-print rounded-2xl bg-info-bg px-5 py-2.5 text-sm font-semibold text-info">
            {m.nav.demoBanner} {m.nav.demoSwitch}{" "}
            {/* Vanliga länkar, inte Link: bytet sätter en ny inloggning och ska inte hämtas i förväg. */}
            {DEMOS.filter((d) => d.key !== demoForPack(user.pack).key).map((d, i) => (
              <span key={d.key}>{i > 0 && " · "}<a href={`/demo/switch?pack=${d.key}`} className="underline">{m.nav.demoNames[d.key]}</a></span>
            ))}
          </p>
        )}
        {/* Kundens läge (docs/kunder.md): pausat för alla, provperiod och varning för den ansvariga. */}
        {user.paused && (
          <p role="status" className="no-print rounded-2xl bg-warn-bg px-5 py-2.5 text-sm font-semibold text-warn">
            {m.nav.pausedBanner}
            {user.pausedAdmin && <> <a href="/settings/export" className="underline">{m.nav.pausedExport}</a></>}
          </p>
        )}
        {user.notice && (
          <p role="status" className={`no-print rounded-2xl px-5 py-2.5 text-sm font-semibold ${user.notice.kind === "warning" ? "bg-warn-bg text-warn" : "bg-info-bg text-info"}`}>
            {user.notice.until === null ? m.nav.trialOpenBanner : fmt(user.notice.kind === "warning" ? m.nav.warningBanner : m.nav.trialBanner, { day: toIso(new Date(user.notice.until)) })}
          </p>
        )}
        {/* Den som är inne med en läslänk får veta hur länge den gäller. Andra läsare får den vanliga raden. */}
        {user.paused ? null : user.readLinkUntil !== null ? (
          <p className="no-print rounded-2xl bg-surface-2 px-5 py-2.5 text-sm font-semibold text-muted">{fmt(m.nav.readLinkBanner, { day: formatDay(new Date(user.readLinkUntil), new Date(), lang) })}</p>
        ) : (
          !canWrite(user.role) && <p className="no-print rounded-2xl bg-surface-2 px-5 py-2.5 text-sm font-semibold text-muted">{m.nav.readerBanner}</p>
        )}
        <main className="flex flex-col gap-6">{children}</main>
        <MaxLengthHint text={m.common.fieldFull} />
      </div>
    </div>
  );
}
