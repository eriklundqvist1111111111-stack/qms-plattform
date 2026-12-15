/** Avvikelser och rapporter (docs/avvikelser.md): rapportera via QR-kod eller i appen, och följ ärendet i steg till klart. */
import type { ModuleDef } from "@/core/modules";

export const reports: ModuleDef = {
  key: "reports",
  name: { sv: "Avvikelser och rapporter", en: "Deviations and reports" },
  short: {
    sv: "Rapportera via QR-kod, utan inloggning. Varje ärende följs i steg tills det är åtgärdat och kontrollerat.",
    en: "Report by QR code, without logging in. Each case is followed step by step until it is fixed and verified.",
  },
  menu: { label: { sv: "Avvikelser", en: "Deviations" }, icon: "alert" },
  evidence: ["reports.handling", "reports.complaints"],
  place: {
    path: "/r",
    label: { sv: "Rapportera en avvikelse", en: "Report a deviation" },
    sign: { sv: "Har något hänt? Rapportera här.", en: "Has something happened? Report it here." },
  },
};
