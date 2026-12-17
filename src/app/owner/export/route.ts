import { notFound } from "next/navigation";
import { prisma } from "@/core/db";
import { getT } from "@/core/i18n/server";
import { requireOwner } from "@/core/owner";
import { unscoped } from "@/core/scope";
import { zipStream, zipStreamResponse } from "@/core/zip";
import { exportAllEntries, exportAllName } from "@/modules/export-all";
import { allUnits, markExported } from "@/modules/export-units";

/**
 * Ägaren hämtar ut allt för ett företag (docs/kunder.md), t.ex. innan det tas bort: /owner/export?company=<id>.
 * Alla enheter. Det står i kundens ändringslogg att ägaren hämtade uppgifterna.
 */
export const maxDuration = 300;

export async function GET(req: Request) {
  await requireOwner();
  const id = (new URL(req.url).searchParams.get("company") ?? "").slice(0, 60);
  const company = id ? await unscoped(() => prisma.company.findFirst({ where: { id, isDemo: false } })) : null;
  if (!company) notFound();
  const units = await allUnits(company.id);
  const actor = (await getT()).m.twoStep.ownerActor;
  await markExported({ id: null, name: actor, email: null }, units);
  return zipStreamResponse(exportAllName(company), zipStream(exportAllEntries(company, units, actor)));
}
