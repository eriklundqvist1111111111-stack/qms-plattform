import { isExtended } from "@/core/levels";
import { levelFor } from "@/core/access";
import { getSessionUser } from "@/core/auth";
import { fileProblem } from "@/core/file-rules";
import { fileStore, prefixFor, saveLocalFile } from "@/core/files";
import { isModuleOn } from "@/core/modules";
import { withUnit } from "@/core/scope";
import { ownerOf, versionForUpload } from "@/modules/documents/files";
import { MODULES } from "@/modules/registry";

/**
 * Uppladdning till mappen på datorn, lokalt och i testerna (docs/dokument.md). I drift finns fillagringen, och då
 * finns inte den här adressen: webbläsaren laddar upp direkt dit. Samma kontroller som för tillståndet i drift.
 */
export async function POST(request: Request): Promise<Response> {
  if (fileStore() !== "local") return new Response(null, { status: 404 });
  const user = await getSessionUser();
  if (!user || user.mustTwoStep || user.isDemo || !user.fileUpload || !isModuleOn(MODULES, user, "documents") || levelFor(user.role, "documents", user.access) !== "write") return new Response(null, { status: 403 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const versionId = String(form?.get("versionId") ?? "").slice(0, 40);
  const pathname = String(form?.get("pathname") ?? "");
  if (!(file instanceof File) || fileProblem(pathname, file.size) || !pathname.startsWith(prefixFor(user.unitId, ownerOf(versionId))) || pathname.includes("..")) return new Response(null, { status: 400 });
  const version = await withUnit(user.unitId, () => versionForUpload(versionId, isExtended(user, "documents")));
  if (typeof version === "string") return new Response(null, { status: 409 });
  return new Response(null, { status: (await saveLocalFile(pathname, new Uint8Array(await file.arrayBuffer()))) ? 200 : 400 });
}
