/**
 * Allergenlistan ur databasen. Allt går genom spärren (src/core/db.ts), så bara den aktuella enhetens
 * rätter syns. Gästernas sida slår upp enheten med listans kod.
 */
import { standingOf } from "@/core/company-status";
import "server-only";
import { todayIso } from "@/core/dates";
import { prisma } from "@/core/db";
import { langOf, type Lang } from "@/core/i18n";
import { PLACE_CODE } from "@/core/places";
import { unscoped, withUnit } from "@/core/scope";
import { byName } from "@/core/sort";
import { themeOf, type ThemeColors } from "@/core/theme";
import { ALLERGENS } from "./list";
import { listState, type ListState } from "./rules";

export type LoadedDish = { id: string; name: string; heading: string; allergens: string[]; guestNote: string; updatedAt: Date };
export type LoadedList = { dishes: LoadedDish[]; code: string | null; reviewedByName: string; state: ListState };

const order = new Map(ALLERGENS.map((a, i) => [a.key, i]));
/** Allergenerna i listans ordning, så att de alltid står likadant. */
const sorted = (keys: string[]) => [...keys].sort((a, b) => (order.get(a) ?? 99) - (order.get(b) ?? 99));

/** Rätterna i bokstavsordning, gästernas kod och listans läge. */
export async function loadAllergens(today = todayIso()): Promise<LoadedList> {
  const [rows, list] = await Promise.all([prisma.dish.findMany(), prisma.allergenList.findFirst()]);
  const dishes = byName(rows).map((d) => ({ id: d.id, name: d.name, heading: d.heading, allergens: sorted(d.allergens), guestNote: d.guestNote, updatedAt: d.updatedAt }));
  return { dishes, code: list?.code ?? null, reviewedByName: list?.reviewedByName ?? "", state: listState({ dishes: dishes.length, reviewedAt: list?.reviewedAt ?? null, changedAt: list?.changedAt ?? null }, today) };
}

export type GuestList = { companyName: string; lang: Lang; theme: ThemeColors | null; company: { isDemo: boolean; modules: string[] }; dishes: LoadedDish[] };

/**
 * Listan bakom gästernas QR-kod, utan inloggning. Enheten kommer från listans kod, aldrig från det mobilen
 * skickar. En okänd kod och en kod med fel form ger samma svar: sidan finns inte. Sidan kontrollerar själv
 * att modulen är på.
 */
export async function guestListByCode(code: string): Promise<GuestList | null> {
  if (!PLACE_CODE.test(code)) return null;
  const list = await unscoped(() => prisma.allergenList.findUnique({ where: { code }, include: { unit: { include: { company: true } } } }));
  if (!list) return null;
  const company = list.unit.company;
  if (standingOf(company, new Date()) === "closed") return null;
  const dishes = (await withUnit(list.unitId, () => loadAllergens())).dishes;
  return { companyName: company.name, lang: langOf(company.language), theme: themeOf(company.theme), company: { isDemo: company.isDemo, modules: company.modules }, dishes };
}
