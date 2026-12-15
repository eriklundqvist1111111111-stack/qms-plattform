/**
 * Modulens eget innehåll: vanliga sorter av mätvärden utan några regler för gränserna, och vad man kan ha
 * gjort när ett värde är utanför gränsen. Gäller alla företag; ett branschpaket kan byta ut det (paketet
 * Kök har kyl, frys och varmhållning med livsmedelsreglernas gränser). Nycklarna byts aldrig när de är i bruk.
 */
import type { Text } from "@/core/modules";
import type { LogsContent } from "./content";

const t = (sv: string, en: string): Text => ({ sv, en });

export const DEFAULT_CONTENT: LogsContent = {
  kinds: [
    { key: "temperatur", name: t("Temperatur", "Temperature"), measure: "°C" },
    { key: "luftfuktighet", name: t("Luftfuktighet", "Humidity"), measure: "%" },
    { key: "tryck", name: t("Tryck", "Pressure"), measure: "bar" },
  ],
  handled: [
    t("Rättade till det direkt", "Put it right straight away"),
    t("Mäter igen snart", "Will measure again soon"),
    t("Behöver ses över", "Needs looking into"),
  ],
};
