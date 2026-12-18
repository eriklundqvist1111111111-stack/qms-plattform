import { levelFor } from "@/core/access";
import { getSessionUser } from "@/core/auth";
import { fileProblem } from "@/core/file-rules";
import { fileStore, saveLocalFile } from "@/core/files";
import { isModuleOn } from "@/core/modules";
import { withUnit } from "@/core/scope";
import { ownUploadPath, recordForUpload } from "@/modules/equipment/files";
import { MODULES } from "@/modules/registry";

/**
 * Uppladdning till mappen på datorn, lokalt och i testerna (docs/utrustning.md). I drift finns fillagringen, och
 * då finns inte den här adressen: webbläsaren laddar upp direkt dit. Samma kontroller som för tillståndet i drift.
 */
export async function POST(request: Request): Promise<Response> {
  if (fileStore() !== "local") return new Response(null, { status: 404 });
  const user = await getSessionUser();
  if (!user || user.mustTwoStep || user.isDemo || !user.fileUpload || !isModuleOn(MODULES, user, "equipment") || levelFor(user.role, "equipment", user.access) !== "write") return new Response(null, { status: 403 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const recordId = String(form?.get("recordId") ?? "").slice(0, 40);
  const pathname = String(form?.get("pathname") ?? "");
  if (!(file instanceof File) || fileProblem(pathname, file.size) || !ownUploadPath(user.unitId, recordId, pathname)) return new Response(null, { status: 400 });
  const record = await withUnit(user.unitId, () => recordForUpload(recordId));
  if (typeof record === "string") return new Response(null, { status: 409 });
  return new Response(null, { status: (await saveLocalFile(pathname, new Uint8Array(await file.arrayBuffer()))) ? 200 : 400 });
}
