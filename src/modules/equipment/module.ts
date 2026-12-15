/** Utrustning (docs/utrustning.md): mätverktyg, maskiner och fordon, med service och kalibrering som återkommer. */
import type { ModuleDef } from "@/core/modules";

export const equipment: ModuleDef = {
  key: "equipment",
  name: { sv: "Utrustning och kalibrering", en: "Equipment and calibration" },
  short: {
    sv: "Mätverktyg, maskiner och fordon med datum för kalibrering, service och besiktning. Det som har gått ut kan spärras, och det syns via platsens QR-kod.",
    en: "Measuring tools, machines and vehicles with dates for calibration, service and inspection. What has expired can be blocked, and it shows through the place's QR code.",
  },
  menu: { label: { sv: "Utrustning", en: "Equipment" }, icon: "wrench" },
  facts: ["equipment.checked"],
  evidence: ["equipment.checked"],
  place: {
    path: "/u",
    label: { sv: "Se om utrustningen får användas", en: "See if the equipment may be used" },
    sign: { sv: "Får utrustningen användas? Se här.", en: "May the equipment be used? See here." },
  },
  links: [
    { with: "reports", text: { sv: "En avvikelse kan gälla en utrustning, och räknas då på den.", en: "A deviation can concern a piece of equipment, and is then counted on it." } },
    { with: "year", text: { sv: "Nästa kalibrering, service och besiktning syns i Året.", en: "The next calibration, service and inspection show in the annual plan." } },
  ],
};
