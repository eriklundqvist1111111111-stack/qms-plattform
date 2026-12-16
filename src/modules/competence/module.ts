/** Kompetens (docs/kompetens.md): vem som har vilka kurser, intyg och behörigheter, när de går ut, och introduktionen. */
import type { ModuleDef } from "@/core/modules";

export const competence: ModuleDef = {
  key: "competence",
  name: { sv: "Kompetens", en: "Competence" },
  short: {
    sv: "Vem som har vilka kurser, intyg och behörigheter, och när de går ut. Introduktionen för nyanställda bockas av här, eller av den som är ny via platsens QR-kod.",
    en: "Who has which courses, certificates and authorisations, and when they expire. The introduction for new employees is ticked off here, or by the newcomer through the place's QR code.",
  },
  menu: { label: { sv: "Kompetens", en: "Competence" }, icon: "graduation-cap" },
  facts: ["competence.intro", "competence.qr"],
  evidence: ["competence.records", "competence.intro"],
  // Bara på de enheter som har slagit på introduktionen via QR-kod (kroken placeAvailable).
  place: {
    path: "/i",
    label: { sv: "Jag är ny här", en: "I am new here" },
    sign: { sv: "Ny här, eller vikarie? Gå igenom introduktionen här.", en: "New here, or a substitute? Go through the introduction here." },
  },
  links: [{ with: "year", text: { sv: "Det som går ut syns i Året.", en: "What expires shows in the annual plan." } }],
};
