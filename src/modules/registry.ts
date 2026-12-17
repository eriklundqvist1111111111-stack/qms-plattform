/**
 * Alla moduler, i den ordning de står i menyn och på sidan Moduler (docs/moduler.md). En ny modul läggs
 * till här, och dess krokar i hook-registry.ts. Grunden (src/core) importerar aldrig härifrån: sidorna
 * skickar listan till grundens regler.
 */
import type { ModuleDef } from "@/core/modules";
import { abuse } from "./abuse/module";
import { allergens } from "./allergens/module";
import { changes } from "./changes/module";
import { checks } from "./checks/module";
import { competence } from "./competence/module";
import { crisis } from "./crisis/module";
import { deliveries } from "./deliveries/module";
import { compliance } from "./compliance/module";
import { documents } from "./documents/module";
import { equipment } from "./equipment/module";
import { excursions } from "./excursions/module";
import { fire } from "./fire/module";
import { logs } from "./logs/module";
import { reports } from "./reports/module";
import { risks } from "./risks/module";
import { suppliers } from "./suppliers/module";
import { workenv } from "./workenv/module";
import { year } from "./year/module";

export const MODULES: ModuleDef[] = [reports, abuse, excursions, checks, logs, deliveries, allergens, risks, workenv, fire, crisis, competence, suppliers, equipment, changes, compliance, documents, year];
