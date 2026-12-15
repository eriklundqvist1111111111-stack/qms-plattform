/** Modulernas exempel i demoföretaget. Körs av prisma/seed.ts, utanför appen. */
import type { Db } from "@/core/audit";
import type { DemoIds } from "@/core/demo";
import { demo as checks } from "./checks/setup";
import { demo as competence } from "./competence/setup";
import { demo as documents } from "./documents/setup";
import { demo as fire } from "./fire/setup";
import { demo as reports } from "./reports/setup";
import { demo as risks } from "./risks/setup";
import { demo as workenv } from "./workenv/setup";
import { demo as year } from "./year/setup";

export async function seedModuleDemos(db: Db, ids: DemoIds): Promise<void> {
  await reports(db, ids);
  await checks(db, ids);
  await risks(db, ids);
  await workenv(db, ids);
  await fire(db, ids);
  await competence(db, ids);
  await documents(db, ids);
  await year(db, ids);
}
