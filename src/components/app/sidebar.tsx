"use client";

import { ChevronLeft, LogOut, Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon, type NavIcon } from "./icons";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  /** En siffra vid menyvalet. `hot`: något som brådskar. `label` läses upp efter siffran. */
  badge?: { count: number; label: string; hot: boolean };
};

/** Kakan som minns om menyn är hopfälld, så att den ritas rätt direkt från servern. */
export const NAV_COOKIE = "qms_nav";
/**
 * På smal skärm är menyn hopfälld bakom en knapp, och fälls ihop igen vid varje sidbyte. Med den här kakan
 * satt till "open" står den utfälld. Den sätts bara av webbläsartesterna (playwright.config.ts), som klickar
 * i menyn på nästan varje sida; menyknappen har ett eget test.
 */
export const MENU_COOKIE = "qms_menu";

type Props = {
  appName: string;
  company: string;
  /** Adressen till företagets logotyp, som då visas i stället för märket. */
  logo: string | null;
  /** Enhetens namn, när det är ett annat än företagets. */
  unit: string | null;
  /** Texten på länken till Byt enhet, när personen har fler än en enhet. */
  switchUnit?: string | null;
  items: NavItem[];
  /** Sökfältet, när en påslagen modul har en sökning. Leder till modulens sida med ?q=… */
  search: { action: string; label: string } | null;
  user: { name: string; role: string; initials: string };
  labels: { menu: string; collapse: string; expand: string; logout: string; openMenu: string; closeMenu: string };
  initialClosed: boolean;
  /** Menyn står utfälld på smal skärm (bara i webbläsartesterna). */
  menuPinned?: boolean;
};

/**
 * Glasmenyn: till vänster på datorn, där den går att fälla ihop till en smal list. På smal skärm ligger den
 * överst som en rad med företagets namn och en menyknapp: menyvalen fälls ut med knappen, så att sidans
 * innehåll syns direkt. Det valda menyvalet har toningen. Inställningar står alltid kvar längst ner på
 * datorn, också när listan med moduler är lång.
 */
export function Sidebar({ appName, company, logo, unit, switchUnit = null, items, search, user, labels, initialClosed, menuPinned = false }: Props) {
  const path = usePathname();
  const [closed, setClosed] = useState(initialClosed);
  // Hopfälld meny visar bara ikonerna på datorn. Texten finns kvar för skärmläsare.
  const text = closed ? "md:sr-only" : "";
  // Menyn på smal skärm: hopfälld från början, och igen när man har valt en sida.
  const [menu, setMenu] = useState({ path, open: menuPinned });
  const menuOpen = menu.path === path ? menu.open : menuPinned;
  const setMenuOpen = (open: boolean) => setMenu({ path, open });
  const small = menuOpen ? "" : "max-md:hidden";
  // Inställningar hör till grunden och ska alltid gå att nå: den ligger för sig, under listan som rullar.
  const main = items.filter((it) => it.href !== "/settings");
  const pinned = items.filter((it) => it.href === "/settings");
  const link = (it: NavItem) => {
    const active = path === it.href || path.startsWith(`${it.href}/`);
    return (
      <li key={it.href}>
        <Link
          href={it.href}
          aria-current={active ? "page" : undefined}
          className={`flex min-h-12 items-center gap-3 rounded-full px-4 text-[15px] ${closed ? "md:justify-center md:px-0" : ""} ${
            active ? "bg-fade shadow-brand on-fade font-semibold text-on-brand" : "font-medium text-ink hover:bg-card/55"
          }`}
        >
          <Icon name={it.icon} />
          <span className={`leading-tight md:flex-1 ${text}`}>{it.label}</span>
          {it.badge && (
            <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${it.badge.hot ? "bg-brand-deep text-on-brand" : "border border-line bg-card/75 text-ink"} ${closed ? "md:hidden" : ""}`}>
              {it.badge.count}
              <span className="sr-only"> {it.badge.label}</span>
            </span>
          )}
        </Link>
      </li>
    );
  };
  const toggle = () => {
    const next = !closed;
    setClosed(next);
    document.cookie = `${NAV_COOKIE}=${next ? "closed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <aside
      className={`glass no-print relative z-10 flex shrink-0 flex-col gap-4 rounded-[32px] px-4 py-5 transition-[width,border-radius] duration-500 md:sticky md:top-6 md:h-[calc(100vh-3rem)] md:py-6 ${
        closed ? "md:w-[88px] md:rounded-[44px]" : "md:w-72"
      }`}
    >
      <div className={`flex items-center gap-3 px-1 ${closed ? "md:justify-center md:px-0" : ""}`}>
        {logo ? (
          // Bilden kommer från databasen och är redan förminskad: en vanlig bild, utan ramverkets bildtjänst.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt={company} width={48} height={48} className="size-12 shrink-0 rounded-2xl bg-card object-contain p-1" />
        ) : (
          <span aria-hidden="true" className="bg-fade grid size-12 shrink-0 place-items-center rounded-full text-xl font-bold text-on-brand">{appName.charAt(0)}</span>
        )}
        <span className={`flex min-w-0 flex-col ${text}`}>
          <b className="text-lg leading-[22px]">{appName}</b>
          <small className="truncate text-[13px] leading-4 text-muted">{company}</small>
          {unit && !switchUnit && <small className="truncate text-[13px] leading-4 text-muted">{unit}</small>}
          {unit && switchUnit && (
            <Link href="/units" aria-label={`${unit}. ${switchUnit}`} className="truncate text-[13px] leading-4 font-semibold text-brand-text underline">{unit}</Link>
          )}
        </span>
        <button type="button" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-controls="app-menu" className="ml-auto flex min-h-12 shrink-0 items-center gap-2 rounded-full border border-control bg-card/60 px-4 text-[15px] font-semibold text-ink md:hidden">
          {menuOpen ? <X size={20} strokeWidth={1.8} aria-hidden="true" /> : <Menu size={20} strokeWidth={1.8} aria-hidden="true" />}
          {menuOpen ? labels.closeMenu : labels.openMenu}
        </button>
      </div>

      <button type="button" onClick={toggle} aria-expanded={!closed} aria-label={closed ? labels.expand : labels.collapse} className="absolute top-6 -right-6 hidden size-12 place-items-center md:grid">
        <span className="shadow-float grid size-9 place-items-center rounded-full bg-card text-ink">
          <ChevronLeft size={16} strokeWidth={2.6} aria-hidden="true" className={`transition-transform duration-500 ${closed ? "rotate-180" : ""}`} />
        </span>
      </button>

      {search && (
        <form action={search.action} role="search" className={`flex h-12 items-center gap-2.5 rounded-full border border-control bg-card/60 px-4 text-sm text-muted ${small} ${closed ? "md:hidden" : ""}`}>
          <Search size={18} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
          <input type="search" name="q" placeholder={search.label} aria-label={search.label} maxLength={100} className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted" />
        </form>
      )}

      <nav id="app-menu" aria-label={labels.menu} className={`flex flex-col gap-1 md:min-h-0 md:flex-1 ${small}`}>
        <ul className="flex flex-wrap gap-1 md:min-h-0 md:flex-1 md:flex-col md:flex-nowrap md:overflow-y-auto">{main.map(link)}</ul>
        {pinned.length > 0 && <ul className="flex flex-wrap gap-1 md:flex-col md:flex-nowrap md:border-t md:border-ink/15 md:pt-2">{pinned.map(link)}</ul>}
      </nav>

      <div className={`hidden items-center gap-3 border-t border-ink/15 px-1 pt-4 md:flex ${closed ? "md:flex-col md:px-0" : ""}`}>
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-deep font-bold text-on-brand">{user.initials}</span>
        <span className={`flex min-w-0 flex-1 flex-col ${text}`}>
          <b className="truncate text-[15px]">{user.name}</b>
          <small className="text-[13px] text-muted">{user.role}</small>
        </span>
        <form action="/logout" method="post">
          <button type="submit" aria-label={labels.logout} title={labels.logout} className="grid size-12 place-items-center rounded-full text-ink hover:bg-card/55">
            <LogOut size={20} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </form>
      </div>
    </aside>
  );
}
