/**
 * Modulens eget innehåll: frågorna om vad en ändring påverkar. Gäller alla företag; ett branschpaket kan byta
 * ut dem. Nycklarna byts aldrig när de är i bruk: svaren sparas på dem.
 */
import type { Text } from "@/core/modules";
import type { ChangesContent } from "./content";

const t = (sv: string, en: string): Text => ({ sv, en });

export const DEFAULT_CONTENT: ChangesContent = {
  questions: [
    { key: "dokument", label: t("Behöver dokument, rutiner eller instruktioner ändras?", "Do documents, procedures or instructions need to change?"), help: t("Till exempel en arbetsinstruktion, en checklista eller en blankett.", "For example a work instruction, a checklist or a form.") },
    { key: "risker", label: t("Ger ändringen nya risker, eller ändrar den risker som redan är bedömda?", "Does the change bring new risks, or change risks that are already assessed?"), help: t("Tänk på arbetsmiljö, kvalitet, brand och miljö.", "Think of work environment, quality, fire and environment.") },
    { key: "utbildning", label: t("Behöver någon utbildas eller informeras?", "Does anyone need training or information?"), help: t("De som berörs ska veta vad som gäller innan ändringen görs.", "Those affected should know what applies before the change is made.") },
    { key: "utrustning", label: t("Påverkas utrustning, lokaler eller system?", "Are equipment, premises or systems affected?"), help: t("Till exempel kalibrering, service, behörigheter eller ombyggnad.", "For example calibration, service, permissions or rebuilding.") },
    { key: "omvarld", label: t("Behöver kunder, leverantörer eller myndigheter få veta, eller ge tillstånd?", "Do customers, suppliers or authorities need to be told, or give permission?"), help: t("Till exempel ett avtal, ett tillstånd eller en anmälan.", "For example an agreement, a permit or a notification.") },
  ],
};
