import { LogOut } from "lucide-react";
import { AppNav, type NavItem } from "@/components/app/nav";
import { requireUser } from "@/core/auth";
import { getT } from "@/core/i18n/server";
import { moduleMenu } from "@/core/modules";
import { canWrite } from "@/core/roles";
import { MODULES } from "@/modules/registry";

/** Allt bakom inloggningen: den mörka menyn till vänster (överst på smal skärm) och innehållet. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { m, lang } = await getT();
  const items: NavItem[] = [
    { href: "/overview", label: m.nav.overview, icon: "home" },
    { href: "/plan", label: m.nav.plan, icon: "list-checks" },
    ...moduleMenu(MODULES, user, lang),
  ];
  const bottom: NavItem[] = [{ href: "/settings", label: m.nav.settings, icon: "settings" }];
  return (
    <div className="min-h-screen md:flex">
      <aside className="on-nav no-print flex flex-col gap-4 bg-nav px-3.5 py-4 text-on-nav md:sticky md:top-0 md:h-screen md:w-60 md:border-r md:border-nav-raised md:shrink-0 md:gap-5 md:overflow-y-auto md:py-5">
        <div className="flex flex-col gap-0.5 px-3">
          <span className="font-display text-[19px] leading-6 font-semibold tracking-[-0.01em]">{user.companyName}</span>
          {user.unitName !== user.companyName && <span className="text-[13px] leading-[18px] text-nav-muted">{user.unitName}</span>}
        </div>
        <AppNav label={m.nav.menu} items={items} bottom={bottom} />
        <div className="hidden flex-col gap-2 px-3 md:flex">
          <span className="text-[13px] leading-[18px] text-nav-muted">
            {user.name} · {m.roles[user.role]}
          </span>
          <form action="/logout" method="post">
            <button type="submit" className="flex min-h-11 items-center gap-2 text-[15px] font-medium text-on-nav hover:underline">
              <LogOut size={18} strokeWidth={1.75} aria-hidden="true" /> {m.nav.logout}
            </button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        {user.isDemo && <p className="no-print bg-info-bg px-5 py-2 text-sm font-semibold text-info md:px-8">{m.nav.demoBanner}</p>}
        {!canWrite(user.role) && <p className="no-print bg-neutral-bg px-5 py-2 text-sm font-semibold text-neutral md:px-8">{m.nav.readerBanner}</p>}
        <main className="mx-auto max-w-[1080px] px-5 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
