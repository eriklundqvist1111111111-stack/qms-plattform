/** Allergener (docs/allergener.md): rätterna och vilka av de 14 allergenerna de innehåller, till gästerna och köket. */
import type { ModuleDef } from "@/core/modules";

export const allergens: ModuleDef = {
  key: "allergens",
  name: { sv: "Allergener", en: "Allergens" },
  short: {
    sv: "Rätterna och vilka av de 14 allergenerna de innehåller. Gästerna ser listan via en QR-kod eller på papper, och köket får ett kort att sätta upp. Appen säger till när listan ska kontrolleras.",
    en: "The dishes and which of the 14 allergens they contain. The guests see the list through a QR code or on paper, and the kitchen gets a chart to put up. The app says when the list is to be checked.",
  },
  menu: { label: { sv: "Allergener", en: "Allergens" }, icon: "utensils" },
  facts: ["allergens.reviewed"],
  evidence: ["allergens.list"],
  links: [{ with: "year", text: { sv: "Nästa kontroll av allergenlistan syns i Året.", en: "The next check of the allergen list shows in the annual plan." } }],
};
