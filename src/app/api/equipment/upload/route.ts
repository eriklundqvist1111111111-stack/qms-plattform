import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { levelFor } from "@/core/access";
import { getSessionUser } from "@/core/auth";
import { FILE_MAX_BYTES, FILE_TYPES, fileTypeOf } from "@/core/file-rules";
import { fileStore } from "@/core/files";
import { isModuleOn } from "@/core/modules";
import { withUnit } from "@/core/scope";
import { ownUploadPath, recordForUpload } from "@/modules/equipment/files";
import { MODULES } from "@/modules/registry";

/**
 * Tillstånd att ladda upp protokollet till ett tillfälle (docs/utrustning.md). Webbläsaren laddar sedan upp filen
 * direkt till fillagringen. Tillståndet ges bara till den som är inloggad, får arbeta i Utrustning och hör till
 * ett företag som har slagit på uppladdning, och gäller bara en plats under den egna enhetens och tillfällets
 * början, en tillåten sorts fil och högst 25 MB.
 */
export async function POST(request: Request): Promise<Response> {
  if (fileStore() !== "blob") return Response.json({ error: "Uppladdning är inte uppsatt." }, { status: 404 });
  const body = (await request.json().catch(() => null)) as HandleUploadBody | null;
  if (!body || body.type !== "blob.generate-client-token") return Response.json({ error: "Ogiltig förfrågan." }, { status: 400 });
  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const user = await getSessionUser();
        if (!user || user.mustTwoStep || user.isDemo || !user.fileUpload || !isModuleOn(MODULES, user, "equipment") || levelFor(user.role, "equipment", user.access) !== "write") throw new Error("Inte tillåtet.");
        const recordId = String(clientPayload ?? "").slice(0, 40);
        const record = await withUnit(user.unitId, () => recordForUpload(recordId));
        if (typeof record === "string") throw new Error("Tillfället finns inte, eller har redan en fil.");
        if (!fileTypeOf(pathname) || !ownUploadPath(user.unitId, recordId, pathname)) throw new Error("Filen tas inte emot.");
        return { allowedContentTypes: [...new Set(Object.values(FILE_TYPES))], maximumSizeInBytes: FILE_MAX_BYTES, addRandomSuffix: false, allowOverwrite: false };
      },
    });
    return Response.json(json, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Det gick inte." }, { status: 400 });
  }
}
