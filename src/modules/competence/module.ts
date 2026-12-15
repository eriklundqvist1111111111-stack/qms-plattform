/** Kompetens (docs/kompetens.md): vem som har vilka kurser, intyg och behörigheter, när de går ut, och introduktionen. */
import type { ModuleDef } from "@/core/modules";

export const competence: ModuleDef = {
  key: "competence",
  name: { sv: "Kompetens", en: "Competence" },
  short: {
    sv: "Vem som har vilka kurser, intyg och behörigheter, och när de går ut. Introduktionen för nyanställda bockas av här.",
    en: "Who has which courses, certificates and authorisations, and when they expire. The introduction for new employees is ticked off here.",
  },
  menu: { label: { sv: "Kompetens", en: "Competence" }, icon: "graduation-cap" },
  facts: ["competence.intro"],
  evidence: ["competence.records", "competence.intro"],
  links: [{ with: "year", text: { sv: "Det som går ut syns i Året.", en: "What expires shows in the annual plan." } }],
};
