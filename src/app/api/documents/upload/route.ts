import { isExtended } from "@/core/levels";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { levelFor } from "@/core/access";
import { getSessionUser } from "@/core/auth";
import { FILE_MAX_BYTES, FILE_TYPES, fileTypeOf } from "@/core/file-rules";
import { fileStore, prefixFor } from "@/core/files";
import { isModuleOn } from "@/core/modules";
import { withUnit } from "@/core/scope";
import { ownerOf, versionForUpload } from "@/modules/documents/files";
import { MODULES } from "@/modules/registry";

/**
 * Tillstånd att ladda upp en fil till en version av ett dokument (docs/dokument.md). Webbläsaren laddar sedan
 * upp filen direkt till fillagringen, så att stora filer inte går genom appen. Tillståndet ges bara till den som
 * är inloggad, får arbeta i Dokument och hör till ett företag som har slagit på uppladdning, och gäller bara en
 * plats under den egna enhetens och versionens början, en tillåten sorts fil och högst 25 MB.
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
        if (!user || user.mustTwoStep || user.isDemo || !user.fileUpload || !isModuleOn(MODULES, user, "documents") || levelFor(user.role, "documents", user.access) !== "write") throw new Error("Inte tillåtet.");
        const versionId = String(clientPayload ?? "").slice(0, 40);
        const version = await withUnit(user.unitId, () => versionForUpload(versionId, isExtended(user, "documents")));
        if (typeof version === "string") throw new Error("Versionen finns inte, eller har redan en fil.");
        const type = fileTypeOf(pathname);
        if (!type || !pathname.startsWith(prefixFor(user.unitId, ownerOf(versionId))) || pathname.includes("..")) throw new Error("Filen tas inte emot.");
        return { allowedContentTypes: [...new Set(Object.values(FILE_TYPES))], maximumSizeInBytes: FILE_MAX_BYTES, addRandomSuffix: false, allowOverwrite: false };
      },
    });
    return Response.json(json, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Det gick inte." }, { status: 400 });
  }
}
