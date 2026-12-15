/**
 * Kränkande behandling (docs/krankande-behandling.md): händelser där ett barn kan ha blivit kränkt, det som
 * ska anmälas till huvudmannen och utredas, och årets plan. För förskolor och andra som lyder under skollagen.
 */
import type { ModuleDef } from "@/core/modules";

export const abuse: ModuleDef = {
  key: "abuse",
  name: { sv: "Kränkande behandling", en: "Degrading treatment" },
  short: {
    sv: "För förskolor: rapportera när ett barn kan ha blivit kränkt, i appen eller via platsens QR-kod, utan barnens namn. Det som är allvarligt eller upprepat anmäls till huvudmannen och utreds i steg. Och årets plan mot kränkande behandling.",
    en: "For preschools: report when a child may have been subjected to degrading treatment, in the app or through the place's QR code, without the children's names. What is serious or repeated is reported to the governing body and investigated in steps. And this year's plan against degrading treatment.",
  },
  menu: { label: { sv: "Kränkningar", en: "Degrading treatment" }, icon: "heart" },
  facts: ["abuse.plan"],
  evidence: ["abuse.plan", "abuse.handling"],
  links: [{ with: "year", text: { sv: "När planen ska göras om syns i Året.", en: "When the plan is due to be redone shows in the annual plan." } }],
  place: {
    path: "/t",
    label: { sv: "Ett barn har blivit kränkt", en: "Report degrading treatment" },
    sign: { sv: "Har ett barn blivit kränkt? Rapportera här, utan namn.", en: "Has a child been subjected to degrading treatment? Report here, without names." },
  },
};
