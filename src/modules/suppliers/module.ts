/** Leverantörer (docs/leverantorer.md): registret, intyg och avtal som går ut, och bedömningen en gång om året. */
import type { ModuleDef } from "@/core/modules";

export const suppliers: ModuleDef = {
  key: "suppliers",
  name: { sv: "Leverantörer", en: "Suppliers" },
  short: {
    sv: "De ni köper av, deras intyg och avtal med slutdatum, och en enkel bedömning en gång om året av de viktigaste.",
    en: "The ones you buy from, their certificates and agreements with end dates, and a simple assessment once a year of the most important ones.",
  },
  menu: { label: { sv: "Leverantörer", en: "Suppliers" }, icon: "truck" },
  facts: ["suppliers.reviewed"],
  evidence: ["suppliers.reviewed"],
  links: [
    { with: "reports", text: { sv: "En avvikelse kan gälla en leverantör, och räknas då per leverantör.", en: "A deviation can concern a supplier, and is then counted per supplier." } },
    { with: "year", text: { sv: "Intyg som går ut och nästa bedömning syns i Året.", en: "Certificates that expire and the next assessment show in the annual plan." } },
  ],
};
