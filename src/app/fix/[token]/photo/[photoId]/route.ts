import { prisma } from "@/core/db";
import { imageType } from "@/core/images";
import { isModuleOn } from "@/core/modules";
import { withUnit } from "@/core/scope";
import { MODULES } from "@/modules/registry";
import { reportByFixToken } from "@/modules/reports/fix-link";
import { photoBytes } from "@/modules/reports/photo-store";

/** En bild till ärendet bakom en engångslänk. Bara bilderna till just det ärendet, och bara så länge länken gäller. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string; photoId: string }> }) {
  const { token, photoId } = await params;
  const report = await reportByFixToken(token);
  if (!report || !isModuleOn(MODULES, report.unit.company, "reports")) return new Response(null, { status: 404 });
  const photo = await withUnit(report.unitId, () => prisma.reportPhoto.findFirst({ where: { id: photoId, reportId: report.id }, select: { data: true, key: true } }));
  const bytes = photo ? await photoBytes(photo) : null;
  const type = bytes ? imageType(bytes) : null;
  if (!bytes || !type) return new Response(null, { status: 404 });
  return new Response(Buffer.from(bytes), { headers: { "Content-Type": type, "Cache-Control": "private, no-store", "Content-Security-Policy": "default-src 'none'" } });
}
