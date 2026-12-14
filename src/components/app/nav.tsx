"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type NavIcon } from "./icons";

export type NavItem = { href: string; label: string; icon: NavIcon };

/** Menyn i den mörka sidomenyn. Det valda menyvalet har företagets huvudfärg. På smal skärm ligger valen i rader överst. */
export function AppNav({ label, items, bottom }: { label: string; items: NavItem[]; bottom: NavItem[] }) {
  const path = usePathname();
  const row = (it: NavItem) => {
    const active = path === it.href || path.startsWith(`${it.href}/`);
    return (
      <li key={it.href} className="list-none">
        <Link
          href={it.href}
          aria-current={active ? "page" : undefined}
          className={`flex min-h-11 items-center gap-2.5 rounded-[10px] px-3 ${active ? "bg-brand font-semibold text-on-brand" : "font-medium text-on-nav hover:bg-nav-raised"}`}
        >
          <Icon name={it.icon} />
          {it.label}
        </Link>
      </li>
    );
  };
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1 md:flex-1 md:flex-col md:flex-nowrap md:gap-3">
      <ul className="contents md:flex md:flex-col md:gap-1">{items.map(row)}</ul>
      <ul className="contents md:mt-auto md:flex md:flex-col md:gap-1 md:border-t md:border-nav-raised md:pt-3">{bottom.map(row)}</ul>
    </nav>
  );
}
