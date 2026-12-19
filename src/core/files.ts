/**
 * Fillagringen (docs/dokument.md): uppladdade filer ligger i Vercel Blob, privat och i Frankfurt, aldrig i
 * databasen. Filerna hämtas alltid genom appen, som kontrollerar vem som frågar: adressen i lagringen lämnas
 * aldrig ut. Lokalt och i testerna, där lagringen inte finns, ligger filerna i en mapp (`FILE_STORE_DIR`).
 * Utan någon av dem går det inte att ladda upp.
 */
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { FILE_MAX_BYTES, fileTypeOf } from "./file-rules";
import { storage, storageKind } from "./storage";

export type FileStore = "blob" | "local";

/**
 * Hur webbläsaren laddar upp, eller null när ingen lagring är uppsatt: "blob" direkt till Vercel Blob, "local"
 * genom appen till mappen. Lagret väljs i src/core/storage (docs/fillagring.md). Ett S3-kompatibelt lager får
 * sin egen väg för uppladdning när det byggs (steg 2): till dess går det inte att ladda upp dit.
 */
export function fileStore(): FileStore | null {
  const kind = storageKind();
  return kind === "s3" ? null : kind;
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

/** Finns filen, och hur stor är den? Null om den inte finns. */
export async function fileInfo(pathname: string): Promise<{ size: number } | null> {
  try {
    return (await storage()?.head(pathname)) ?? null;
  } catch {
    return null;
  }
}

/** Filens innehåll som en ström, eller null om den inte finns. */
export async function openFile(pathname: string): Promise<ReadableStream<Uint8Array> | null> {
  try {
    return (await storage()?.get(pathname)) ?? null;
  } catch {
    return null;
  }
}

/**
 * Filens kontrollsumma (sha256, som hex) och storlek, räknade på det som verkligen ligger i lagret. Null om
 * filen inte finns. Används när filen sparas, och när filerna kontrolleras mot sina kontrollsummor.
 */
export async function fileChecksum(pathname: string): Promise<{ sha256: string; size: number } | null> {
  const stream = await openFile(pathname);
  if (!stream) return null;
  const hash = createHash("sha256");
  let size = 0;
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    hash.update(value);
    size += value.length;
  }
  return { sha256: hash.digest("hex"), size };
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

/**
 * Tar bort filen ur lagret för gott. Finns den inte händer inget. Används bara för en uppladdning som aldrig
 * blev en fil i registret, och när ett avslutat företag raderas: en fil som är sparad tas annars aldrig bort
 * härifrån, utan märks som raderad (src/core/stored-files.ts, docs/fillagring.md).
 */
export async function removeFile(pathname: string): Promise<void> {
  try {
    await storage()?.delete(pathname);
  } catch (e) {
    console.error("removeFile", e);
  }
}

/**
 * Sparar en fil som servern själv har tagit emot och kontrollerat (en bild till ett ärende). Stora filer laddas
 * i stället upp direkt från webbläsaren. Svarar med om det gick: utan fillagring sparas inget.
 */
export async function saveFile(pathname: string, bytes: Uint8Array, type: string): Promise<boolean> {
  const store = storage();
  if (!store) return false;
  await store.put(pathname, bytes, type);
  return true;
}

/** Hela filens innehåll, för små filer som bilder. Null om den inte finns. */
export async function readFile(pathname: string): Promise<Uint8Array | null> {
  const stream = await openFile(pathname);
  return stream ? new Uint8Array(await new Response(stream).arrayBuffer()) : null;
}

/** Sparar en fil i mappen, lokalt och i testerna. I drift laddar webbläsaren upp direkt till lagringen. */
export async function saveLocalFile(pathname: string, bytes: Uint8Array): Promise<boolean> {
  const store = storage();
  if (store?.name !== "local" || bytes.byteLength > FILE_MAX_BYTES || !fileTypeOf(pathname)) return false;
  // En uppladdning till samma plats en gång till ersätter den förra, som förut.
  await store.delete(pathname);
  await store.put(pathname, bytes, fileTypeOf(pathname)!);
  return true;
}
