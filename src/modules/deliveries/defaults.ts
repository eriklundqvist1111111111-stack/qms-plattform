/**
 * Modulens eget innehåll: en ankomstkontroll för vilket företag som helst, utan mätvärden. Ett branschpaket
 * kan byta ut det (paketet Kök har kylvarornas och frysvarornas temperatur). Nycklarna byts aldrig när de
 * är i bruk.
 */
import type { Text } from "@/core/modules";
import type { DeliveriesContent } from "./content";

const t = (sv: string, en: string): Text => ({ sv, en });

export const DEFAULT_CONTENT: DeliveriesContent = {
  readings: [],
  checks: [
    { key: "ratt-vara", text: t("Var det rätt vara och rätt antal?", "Was it the right goods and the right quantity?") },
    { key: "hel", text: t("Var godset helt och oskadat?", "Were the goods whole and undamaged?") },
    { key: "papper", text: t("Stämde följesedeln och märkningen?", "Were the delivery note and the labelling correct?") },
  ],
};
