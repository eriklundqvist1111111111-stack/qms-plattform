/**
 * Modulens eget innehåll: förslag på det som görs regelbundet med en utrustning. Gäller alla företag; ett
 * branschpaket kan byta ut det. Nycklarna byts aldrig när de är i bruk.
 */
import type { Text } from "@/core/modules";
import type { EquipmentContent } from "./content";

const t = (sv: string, en: string): Text => ({ sv, en });

export const DEFAULT_CONTENT: EquipmentContent = {
  checks: [
    { key: "kalibrering", name: t("Kalibrering", "Calibration"), blocks: true },
    { key: "service", name: t("Service", "Service") },
    { key: "besiktning", name: t("Besiktning", "Inspection"), blocks: true },
  ],
};
