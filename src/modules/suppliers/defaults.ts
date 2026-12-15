/**
 * Modulens eget innehåll: förslag på vanliga intyg och avtal, och bedömningens punkter. Gäller alla
 * företag; ett branschpaket kan byta ut det. Nycklarna byts aldrig när de är i bruk.
 */
import type { Text } from "@/core/modules";
import type { SuppliersContent } from "./content";

const t = (sv: string, en: string): Text => ({ sv, en });

export const DEFAULT_CONTENT: SuppliersContent = {
  certs: [
    { key: "avtal", name: t("Avtal", "Agreement") },
    { key: "iso-9001", name: t("ISO 9001-certifikat", "ISO 9001 certificate") },
    { key: "iso-14001", name: t("ISO 14001-certifikat", "ISO 14001 certificate") },
    { key: "forsakring", name: t("Ansvarsförsäkring", "Liability insurance") },
  ],
  review: [
    { key: "kvalitet", label: t("Levererar det vi har beställt, med rätt kvalitet", "Delivers what we have ordered, with the right quality") },
    { key: "tid", label: t("Levererar i tid", "Delivers on time") },
    { key: "kontakt", label: t("Svarar snabbt, och rättar till det som blir fel", "Answers quickly, and puts right what goes wrong") },
    { key: "villkor", label: t("Pris och villkor är som vi har kommit överens om", "Price and terms are as we have agreed") },
    { key: "intyg", label: t("Intyg och avtal är aktuella", "Certificates and agreements are up to date") },
  ],
};
