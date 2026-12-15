/** Kontroller och ronder (docs/kontroller.md): checklistor i mobilen, med protokoll. */
import type { ModuleDef } from "@/core/modules";

export const checks: ModuleDef = {
  key: "checks",
  name: { sv: "Kontroller och ronder", en: "Checks and inspections" },
  short: {
    sv: "Checklistor i mobilen för det som ska kontrolleras regelbundet. Varje kontroll ger ett protokoll, och en brist följs upp.",
    en: "Checklists on the phone for what is to be checked regularly. Each check gives a record, and an issue is followed up.",
  },
  menu: { label: { sv: "Kontroller", en: "Checks" }, icon: "clipboard-check" },
  facts: ["checks.any"],
  evidence: ["checks.done"],
  place: {
    path: "/k",
    label: { sv: "Gör en kontroll", en: "Do a check" },
    sign: { sv: "Dags för kontroll? Gör den här.", en: "Time for a check? Do it here." },
  },
  links: [
    { with: "reports", text: { sv: "En brist vid en kontroll blir en avvikelse, med bild. Annars blir den en åtgärd i handlingsplanen.", en: "An issue found in a check becomes a deviation, with a photo. Otherwise it becomes an action in the action plan." } },
    { with: "year", text: { sv: "Kontrollerna syns i Året, tillsammans med det andra som återkommer.", en: "The checks show in the annual plan, together with everything else that recurs." } },
  ],
};
