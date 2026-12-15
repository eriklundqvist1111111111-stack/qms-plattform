/**
 * De 14 ämnena och produkterna som orsakar allergi eller intolerans, i den ordning de står i förordning (EU)
 * nr 1169/2011, bilaga II (kontrollerad mot förordningens text, docs/allergener.md). De är lag, inte
 * innehåll i ett branschpaket: listan är densamma för alla. Nycklarna sparas på rätterna och byts aldrig.
 */
import type { Lang } from "@/core/i18n";
import type { Text } from "@/core/modules";

export type Allergen = { key: string; name: Text; short: Text; detail?: Text };

const t = (sv: string, en: string): Text => ({ sv, en });

export const ALLERGENS: Allergen[] = [
  { key: "gluten", name: t("Gluten", "Gluten"), short: t("Gluten", "Gluten"), detail: t("vete, dinkel, råg, korn, havre", "wheat, spelt, rye, barley, oats") },
  { key: "kraftdjur", name: t("Kräftdjur", "Crustaceans"), short: t("Kräftdjur", "Crust."), detail: t("räkor, kräftor, krabba, hummer", "prawns, crayfish, crab, lobster") },
  { key: "agg", name: t("Ägg", "Eggs"), short: t("Ägg", "Eggs") },
  { key: "fisk", name: t("Fisk", "Fish"), short: t("Fisk", "Fish") },
  { key: "jordnotter", name: t("Jordnötter", "Peanuts"), short: t("Jordnöt", "Peanut") },
  { key: "soja", name: t("Soja", "Soya"), short: t("Soja", "Soya") },
  { key: "mjolk", name: t("Mjölk", "Milk"), short: t("Mjölk", "Milk"), detail: t("även laktos", "including lactose") },
  { key: "notter", name: t("Nötter", "Nuts"), short: t("Nötter", "Nuts"), detail: t("mandel, hasselnöt, valnöt, cashew, pekan, paranöt, pistasch, macadamia", "almond, hazelnut, walnut, cashew, pecan, Brazil nut, pistachio, macadamia") },
  { key: "selleri", name: t("Selleri", "Celery"), short: t("Selleri", "Celery") },
  { key: "senap", name: t("Senap", "Mustard"), short: t("Senap", "Mustard") },
  { key: "sesam", name: t("Sesamfrön", "Sesame seeds"), short: t("Sesam", "Sesame") },
  { key: "sulfit", name: t("Svaveldioxid och sulfiter", "Sulphur dioxide and sulphites"), short: t("Sulfit", "Sulphite"), detail: t("över 10 mg per kg eller liter, till exempel i vin och torkad frukt", "above 10 mg per kg or litre, for example in wine and dried fruit") },
  { key: "lupin", name: t("Lupin", "Lupin"), short: t("Lupin", "Lupin") },
  { key: "blotdjur", name: t("Blötdjur", "Molluscs"), short: t("Blötdjur", "Molluscs"), detail: t("musslor, ostron, bläckfisk, snäckor", "mussels, oysters, squid, snails") },
];

export const ALLERGEN_KEYS = new Set(ALLERGENS.map((a) => a.key));

/** Allergenerna i en rätt, i listans ordning. Okända nycklar hoppas över. */
export function allergensOf(keys: string[]): Allergen[] {
  return ALLERGENS.filter((a) => keys.includes(a.key));
}

/** "Gluten, mjölk och ägg", eller texten för inga av de 14. */
export function allergenText(keys: string[], lang: Lang, words: { none: string; and: string }): string {
  const names = allergensOf(keys).map((a, i) => (i === 0 ? a.name[lang] : a.name[lang].toLowerCase()));
  if (names.length === 0) return words.none;
  if (names.length === 1) return names[0]!;
  return `${names.slice(0, -1).join(", ")} ${words.and} ${names.at(-1)}`;
}

/** Rätten innehåller något av det gästen inte tål. */
export function containsAny(dish: string[], avoid: string[]): boolean {
  return avoid.some((k) => dish.includes(k));
}
