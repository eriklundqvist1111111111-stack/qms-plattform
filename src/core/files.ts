/**
 * Fillagringen (docs/dokument.md): uppladdade filer ligger i Vercel Blob, privat och i Frankfurt, aldrig i
 * databasen. Filerna hämtas alltid genom appen, som kontrollerar vem som frågar: adressen i lagringen lämnas
 * aldrig ut. Lokalt och i testerna, där lagringen inte finns, ligger filerna i en mapp (`FILE_STORE_DIR`).
 * Utan någon av dem går det inte att ladda upp.
 */
import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, head } from "@vercel/blob";
import { FILE_MAX_BYTES, fileTypeOf } from "./file-rules";

export type FileStore = "blob" | "local";

/** Var filerna ligger, eller null när ingen lagring är uppsatt. */
export function fileStore(): FileStore | null {
  if (process.env.BLOB_READ_WRITE_TOKEN) return "blob";
  return process.env.FILE_STORE_DIR ? "local" : null;
}

/**
 * Platsen i lagringen för en ny fil: enheten, det filen hör till, en slumpad del som inte går att gissa, och
 * filens namn. `owner` är t.ex. "dokument/<versionens id>".
 */
export function newPathname(unitId: string, owner: string, name: string): string {
  return `${prefixFor(unitId, owner)}${randomBytes(16).toString("hex")}/${name}`;
}

/** Början på platsen för allt som hör till `owner` på enheten. En uppladdning måste hamna under den. */
export function prefixFor(unitId: string, owner: string): string {
  return `${unitId}/${owner}/`;
}

function localPath(pathname: string): string {
  const root = path.resolve(process.env.FILE_STORE_DIR ?? "");
  const full = path.resolve(root, pathname);
  if (!full.startsWith(`${root}${path.sep}`)) throw new Error("Filens plats ligger utanför lagringen.");
  return full;
}

/** Finns filen, och hur stor är den? Null om den inte finns. */
export async function fileInfo(pathname: string): Promise<{ size: number } | null> {
  const store = fileStore();
  try {
    if (store === "blob") return { size: (await head(pathname)).size };
    if (store === "local") return { size: (await stat(localPath(pathname))).size };
  } catch {
    return null;
  }
  return null;
}

/** Filens innehåll som en ström, eller null om den inte finns. */
export async function openFile(pathname: string): Promise<ReadableStream<Uint8Array> | null> {
  const store = fileStore();
  try {
    if (store === "blob") {
      const found = await get(pathname, { access: "private", useCache: false });
      return found && found.statusCode === 200 ? found.stream : null;
    }
    if (store === "local") {
      const bytes = new Uint8Array(await readFile(localPath(pathname)));
      return new Blob([bytes]).stream();
    }
  } catch {
    return null;
  }
  return null;
}

/** Filens första byte (högst `max`), för att se vad filen verkligen är. Null om den inte finns. */
export async function fileHead(pathname: string, max = 4096): Promise<Uint8Array | null> {
  const stream = await openFile(pathname);
  if (!stream) return null;
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    while (size < max) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      parts.push(value);
      size += value.length;
    }
  } finally {
    // Resten av filen behövs inte.
    await reader.cancel().catch(() => undefined);
  }
  const out = new Uint8Array(Math.min(size, max));
  let at = 0;
  for (const p of parts) {
    const take = p.subarray(0, out.length - at);
    out.set(take, at);
    at += take.length;
    if (at >= out.length) break;
  }
  return out;
}

/** Tar bort filen ur lagringen. Finns den inte händer inget. */
export async function removeFile(pathname: string): Promise<void> {
  const store = fileStore();
  try {
    if (store === "blob") await del(pathname);
    if (store === "local") await rm(localPath(pathname), { force: true });
  } catch (e) {
    console.error("removeFile", e);
  }
}

/** Sparar en fil i mappen, lokalt och i testerna. I drift laddar webbläsaren upp direkt till lagringen. */
export async function saveLocalFile(pathname: string, bytes: Uint8Array): Promise<boolean> {
  if (fileStore() !== "local" || bytes.byteLength > FILE_MAX_BYTES || !fileTypeOf(pathname)) return false;
  const full = localPath(pathname);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes);
  return true;
}
