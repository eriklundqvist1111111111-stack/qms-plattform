import { prisma } from "@/core/db";
import { openFile } from "@/core/files";
import { withUnit } from "@/core/scope";
import { requireModule } from "@/modules/guard";

/**
 * Hämtar filen till en version av ett dokument (docs/dokument.md). Bara för den som är inloggad och ser Dokument,
 * och bara filer på den egna enheten. Filen skickas genom appen: adressen i fillagringen lämnas aldrig ut.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const user = await requireModule("documents");
  const id = String((await params).id).slice(0, 40);
  const file = await withUnit(user.unitId, () => prisma.documentFile.findFirst({ where: { id }, select: { name: true, type: true, pathname: true } }));
  const stream = file ? await openFile(file.pathname) : null;
  if (!file || !stream) return new Response(null, { status: 404 });
  return new Response(stream, {
    headers: {
      "Content-Type": file.type,
      // Filen laddas alltid ner, och öppnas aldrig som en sida i appens namn.
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
