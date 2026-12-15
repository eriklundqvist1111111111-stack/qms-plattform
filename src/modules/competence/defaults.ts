/**
 * Modulens eget innehåll: förslag på vanliga kompetenser, och introduktionens punkter. Gäller alla företag;
 * ett branschpaket kan byta ut det. Källorna till giltighetstiderna står i docs/kompetens.md. Nycklarna
 * byts aldrig när de är i bruk.
 */
import type { Text } from "@/core/modules";
import type { CompetenceContent } from "./content";

const t = (sv: string, en: string): Text => ({ sv, en });

export const DEFAULT_CONTENT: CompetenceContent = {
  skills: [
    { key: "brandskydd", name: t("Brandskyddsutbildning", "Fire safety training"), months: 36, forAll: true },
    { key: "hlr", name: t("Första hjälpen och HLR", "First aid and CPR"), months: 12 },
    { key: "truck", name: t("Truckförare", "Forklift driver"), months: null },
    { key: "heta-arbeten", name: t("Heta arbeten", "Hot work"), months: 60 },
    { key: "fallskydd", name: t("Fallskydd", "Fall protection"), months: null },
    { key: "arbetsmiljo", name: t("Arbetsmiljöutbildning", "Work environment training"), months: null },
  ],
  intro: [
    { key: "chef", text: t("Vet vem som är närmaste chef, och vem man frågar", "Knows who the immediate manager is, and whom to ask") },
    { key: "risker", text: t("Har gått igenom riskerna i arbetet och hur man arbetar säkert", "Has gone through the risks of the work and how to work safely") },
    { key: "skyddsutrustning", text: t("Har fått den skyddsutrustning som behövs, och vet när den ska användas", "Has been given the protective equipment needed, and knows when to use it") },
    { key: "maskiner", text: t("Har fått en genomgång av de maskiner och verktyg som ska användas", "Has been shown the machines and tools that are to be used") },
    { key: "brand", text: t("Vet var släckare, nödutgångar och återsamlingsplatsen finns", "Knows where the extinguishers, emergency exits and assembly point are") },
    { key: "forsta-hjalpen", text: t("Vet var första hjälpen finns, och vem som kan ge den", "Knows where first aid is, and who can give it") },
    { key: "rapportera", text: t("Vet hur man rapporterar olyckor, tillbud och risker", "Knows how to report accidents, near misses and risks") },
    { key: "rutiner", text: t("Har läst arbetsmiljöpolicyn och de rutiner som gäller arbetet", "Has read the work environment policy and the procedures that apply to the work") },
    { key: "skyddsombud", text: t("Vet vem som är skyddsombud", "Knows who the safety representative is") },
  ],
};
