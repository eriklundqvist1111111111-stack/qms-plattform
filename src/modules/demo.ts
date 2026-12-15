/** Modulernas exempel i demoföretaget. Körs av prisma/seed.ts, utanför appen. */
import type { Db } from "@/core/audit";
import type { DemoIds } from "@/core/demo";
import { demo as checks } from "./checks/setup";
import { demo as competence } from "./competence/setup";
import { demo as documents } from "./documents/setup";
import { demo as fire } from "./fire/setup";
import { demo as reports } from "./reports/setup";
import { demo as risks } from "./risks/setup";
import { DEMO_SUPPLIER, demo as suppliers } from "./suppliers/setup";
import { demo as workenv } from "./workenv/setup";
import { demo as year } from "./year/setup";

export async function seedModuleDemos(db: Db, ids: DemoIds): Promise<void> {
  // Leverantörerna först: en av demons avvikelser gäller en leverantör. Det är här modulernas exempel
  // knyts ihop, inte i modulerna (de känner inte till varandra).
  await suppliers(db, ids);
  const supplier = await db.supplier.findFirst({ where: { name: DEMO_SUPPLIER }, select: { id: true, name: true } });
  await reports(db, ids, supplier ? { kind: "suppliers", ...supplier } : null);
  await checks(db, ids);
  await risks(db, ids);
  await workenv(db, ids);
  await fire(db, ids);
  await competence(db, ids);
  await documents(db, ids);
  await year(db, ids);
}
