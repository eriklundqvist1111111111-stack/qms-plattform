/** Modulernas exempel i demoföretaget. Körs av prisma/seed.ts, utanför appen. */
import type { Db } from "@/core/audit";
import { fmt } from "@/core/i18n";
import type { DemoIds } from "@/core/demo";
import { demo as changes } from "./changes/setup";
import { demo as checks } from "./checks/setup";
import { demo as competence } from "./competence/setup";
import { demo as compliance } from "./compliance/setup";
import { demo as crisis } from "./crisis/setup";
import { demo as deliveries } from "./deliveries/setup";
import { demo as documents } from "./documents/setup";
import { DEMO_EQUIPMENT, demo as equipment } from "./equipment/setup";
import { label } from "./equipment/rules";
import { demo as fire } from "./fire/setup";
import { demo as logs } from "./logs/setup";
import { MODULES } from "./registry";
import { messages as reportWords } from "./reports/messages";
import { demo as reports } from "./reports/setup";
import { demo as risks } from "./risks/setup";
import { DEMO_SUPPLIER, demo as suppliers } from "./suppliers/setup";
import { demo as workenv } from "./workenv/setup";
import { demo as year } from "./year/setup";

/**
 * Modulerna som är på i demon: alla utom dem som bara hör hemma i ett kök eller en förskola. Demoföretaget
 * är en verkstad, och har varken allergenlista, ärenden om kränkande behandling eller utflykter.
 */
export const DEMO_MODULES: string[] = MODULES.map((m) => m.key).filter((k) => k !== "allergens" && k !== "abuse" && k !== "excursions");

export async function seedModuleDemos(db: Db, ids: DemoIds): Promise<void> {
  // Leverantörerna och utrustningen först: två av demons avvikelser gäller en leverantör och en maskin.
  // Det är här modulernas exempel knyts ihop, inte i modulerna (de känner inte till varandra).
  await suppliers(db, ids);
  await equipment(db, ids);
  const supplier = await db.supplier.findFirst({ where: { name: DEMO_SUPPLIER }, select: { id: true, name: true } });
  const machine = await db.equipment.findFirst({ where: DEMO_EQUIPMENT, select: { id: true, name: true, tag: true } });
  await reports(db, ids, { supplier: supplier ? { kind: "suppliers", ...supplier } : null, machine: machine ? { kind: "equipment", id: machine.id, name: label(machine) } : null });
  await checks(db, ids);
  // Efter kontrollerna: två av mätpunkterna loggas via QR-koden i Lagret, som läggs upp där.
  await logs(db, ids);
  // Leveransen med anmärkning är plåten med fel mått: den pekar på avvikelsen som redan finns om leverantören.
  const about = supplier ? await db.report.findFirst({ where: { subjectKind: "suppliers", subjectId: supplier.id }, select: { id: true, number: true } }) : null;
  await deliveries(db, ids, { supplier: supplier ? { kind: "suppliers", ...supplier } : null, issue: about ? { kind: "reports", id: about.id, label: fmt(reportWords.sv.caseNo, { n: about.number }) } : null });
  await risks(db, ids);
  await workenv(db, ids);
  await fire(db, ids);
  await changes(db, ids);
  await crisis(db, ids);
  await competence(db, ids);
  await compliance(db, ids);
  await documents(db, ids);
  await year(db, ids);
}
