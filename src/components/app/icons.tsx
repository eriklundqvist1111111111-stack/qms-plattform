import { Backpack, Blocks, Building2, CalendarDays, ClipboardCheck, Compass, FileText, Flame, GraduationCap, HardHat, Heart, House, LifeBuoy, ListChecks, Package, Settings, Shield, Shuffle, Siren, SquareCheck, Thermometer, TriangleAlert, Truck, Utensils, Wrench, type LucideIcon } from "lucide-react";
import type { IconName } from "@/core/modules";

/** Ikonerna i menyn: grundens egna och de en modul kan välja (ICONS i src/core/modules.ts). */
export type NavIcon = IconName | "home" | "list-checks" | "compass" | "settings" | "help";

const MAP: Record<NavIcon, LucideIcon> = {
  home: House,
  "list-checks": ListChecks,
  compass: Compass,
  settings: Settings,
  help: LifeBuoy,
  blocks: Blocks,
  "file-text": FileText,
  calendar: CalendarDays,
  alert: TriangleAlert,
  "check-square": SquareCheck,
  thermometer: Thermometer,
  shield: Shield,
  "hard-hat": HardHat,
  flame: Flame,
  "graduation-cap": GraduationCap,
  truck: Truck,
  wrench: Wrench,
  "clipboard-check": ClipboardCheck,
  utensils: Utensils,
  building: Building2,
  package: Package,
  siren: Siren,
  heart: Heart,
  backpack: Backpack,
  shuffle: Shuffle,
};

/** Linjeikon, 20 px, i textens färg. */
export function Icon({ name }: { name: NavIcon }) {
  const C = MAP[name];
  return <C size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />;
}
