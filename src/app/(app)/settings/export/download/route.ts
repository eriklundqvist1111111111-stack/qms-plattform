import { redirect } from "next/navigation";
import { actorOf } from "@/core/audit";
import { requireUser } from "@/core/auth";
import { prisma } from "@/core/db";
import { unscoped } from "@/core/scope";
import { zipStream, zipStreamResponse } from "@/core/zip";
import { exportAllEntries, exportAllName } from "@/modules/export-all";
import { adminUnits, markExported } from "@/modules/export-units";

/**
 * Exporten av allt (docs/kunder.md) som en zip-fil: enheterna där den inloggade är ansvarig. Också när
 * företaget är pausat: kundens uppgifter är kundens. Filen skickas medan den byggs.
 */
export const maxDuration = 300;

export async function GET() {
  const user = await requireUser({ admin: true, pausedToo: true });
  if (user.isDemo) redirect("/settings");
  const company = await unscoped(() => prisma.company.findUniqueOrThrow({ where: { id: user.companyId } }));
  const units = await adminUnits(user.accountId, user.companyId);
  if (units.length === 0) redirect("/settings");
  await markExported(actorOf(user), units);
  return zipStreamResponse(exportAllName(company), zipStream(exportAllEntries(company, units, user.name)));
}
