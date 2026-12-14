import { prisma } from "@/core/db";
import { imageType } from "@/core/images";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";

/** En bild till ett ärende. Bara för inloggade på enheten: spärren gör att andras bilder inte hittas. */
export async function GET(_req: Request, { params }: { params: Promise<{ photoId: string }> }) {
  const user = await requireModule("reports");
  const { photoId } = await params;
  const photo = await withUnit(user.unitId, () => prisma.reportPhoto.findFirst({ where: { id: photoId }, select: { data: true } }));
  // Typen läses ur bilden en gång till, så att inget annat än en bild någonsin skickas härifrån.
  const type = photo ? imageType(photo.data) : null;
  if (!photo || !type) return new Response(null, { status: 404 });
  return new Response(Buffer.from(photo.data), { headers: { "Content-Type": type, "Cache-Control": "private, max-age=31536000, immutable", "Content-Security-Policy": "default-src 'none'" } });
}
