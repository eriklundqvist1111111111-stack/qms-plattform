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
  extended: {
    sv: "Varje ärende klassas med typ av händelse och allvarlighet innan det utreds, och får en dag då det ska vara klart. Ett ärende som inte var en avvikelse kan avfärdas. Att rapportera är lika enkelt som förut.",
    en: "Each case is classified with type of event and severity before it is investigated, and gets a day when it should be done. A case that was not a deviation can be dismissed. Reporting is as simple as before.",
  },
  place: {
    path: "/r",
    label: { sv: "Rapportera en avvikelse", en: "Report a deviation" },
    sign: { sv: "Har något hänt? Rapportera här.", en: "Has something happened? Report it here." },
  },
};
