/** Formen på appens branschpaket: grundens form, med det varje modul kan fyllas med (docs/moduler.md). */
import type { Text } from "@/core/modules";
import type { Pack } from "@/core/packs";
import type { AbuseContent } from "@/modules/abuse/content";
import type { ChecksContent } from "@/modules/checks/content";
import type { CompetenceContent } from "@/modules/competence/content";
import type { ComplianceContent } from "@/modules/compliance/content";
import type { CrisisContent } from "@/modules/crisis/content";
import type { DeliveriesContent } from "@/modules/deliveries/content";
import type { DocumentsContent } from "@/modules/documents/content";
import type { EquipmentContent } from "@/modules/equipment/content";
import type { ExcursionsContent } from "@/modules/excursions/content";
import type { LogsContent } from "@/modules/logs/content";
import type { FireContent } from "@/modules/fire/content";
import type { ReportsContent } from "@/modules/reports/content";
import type { RisksContent } from "@/modules/risks/content";
import type { SuppliersContent } from "@/modules/suppliers/content";
import type { ChangesContent } from "@/modules/changes/content";
import type { WorkEnvContent } from "@/modules/workenv/content";
import type { YearContent } from "@/modules/year/content";

/** Modulernas delar av ett paket, per modulens nyckel. Ett paket importerar bara typer från modulerna. */
export type PackContent = { documents?: DocumentsContent; year?: YearContent; checks?: ChecksContent; risks?: RisksContent; workenv?: WorkEnvContent; fire?: FireContent; competence?: CompetenceContent; suppliers?: SuppliersContent; equipment?: EquipmentContent; compliance?: ComplianceContent; logs?: LogsContent; deliveries?: DeliveriesContent; crisis?: CrisisContent; abuse?: AbuseContent; excursions?: ExcursionsContent; reports?: ReportsContent; changes?: ChangesContent };

export type AppPack = Pack<PackContent>;

/** En text på båda språken: t("Ja", "Yes"). */
export function t(sv: string, en: string): Text {
  return { sv, en };
}
