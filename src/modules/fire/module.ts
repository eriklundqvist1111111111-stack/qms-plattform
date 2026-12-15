/** Brandskydd (docs/brandskydd.md): vem som ansvarar, utrustningen, reglerna, utbildningen och utrymningsövningarna. */
import type { ModuleDef } from "@/core/modules";

export const fire: ModuleDef = {
  key: "fire",
  name: { sv: "Brandskydd", en: "Fire safety" },
  short: {
    sv: "Det systematiska brandskyddsarbetet: vem som ansvarar för vad, var utrustningen finns, reglerna, utbildningen och utrymningsövningarna.",
    en: "Systematic fire safety management: who is responsible for what, where the equipment is, the rules, the training and the evacuation drills.",
  },
  menu: { label: { sv: "Brandskydd", en: "Fire safety" }, icon: "flame" },
  facts: ["fire.responsibility", "fire.rules", "fire.practice"],
  evidence: ["fire.responsibility", "fire.rules", "fire.practice"],
  links: [
    { with: "checks", text: { sv: "Kontrollen av släckare, varnare och utrymningsvägar görs med en checklista under Kontroller.", en: "The check of extinguishers, detectors and escape routes is done with a checklist under Checks." } },
    { with: "year", text: { sv: "Nästa utrymningsövning och nästa utbildning syns i Året.", en: "The next evacuation drill and the next training show in the annual plan." } },
  ],
};
