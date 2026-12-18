/**
 * Vilket lager filerna ligger i, och vilka lager kopiorna ska till (docs/fillagring.md). Allt kommer från
 * miljövariabler: inget är hårdkodat, och ett byte av lager är en inställning.
 *
 * - `STORAGE_PROVIDER`: `blob` (Vercel Blob), `local` (en mapp, lokalt och i testerna) eller `s3` (ett
 *   S3-kompatibelt lager som Cloudflare R2: byggs i steg 2). Utan den väljs lagret som förut: Vercel Blob när
 *   `BLOB_READ_WRITE_TOKEN` finns, annars mappen i `FILE_STORE_DIR`.
 * - `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_REGION`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET`: det
 *   S3-kompatibla lagret.
 * - `BACKUP_PROVIDER`, `BACKUP_ENDPOINT`, `BACKUP_BUCKET`, `BACKUP_ACCESS_KEY`, `BACKUP_SECRET`, och
 *   `BACKUP_DIR` för en mapp: lagret som den nattliga kopian går till.
 */
import "server-only";
import { blobProvider } from "./blob";
import { localProvider } from "./local";
import type { StorageProvider } from "./provider";

export type { ListPage, StorageProvider, StoredObject } from "./provider";

export type StoreKind = "blob" | "local" | "s3";

/** Vilket lager som är valt, eller null när inget är uppsatt. */
export function storageKind(env: NodeJS.ProcessEnv = process.env): StoreKind | null {
  const chosen = (env.STORAGE_PROVIDER ?? "").trim().toLowerCase();
  if (chosen === "blob") return env.BLOB_READ_WRITE_TOKEN ? "blob" : null;
  if (chosen === "local") return env.FILE_STORE_DIR ? "local" : null;
  if (chosen === "s3") return env.STORAGE_ENDPOINT && env.STORAGE_BUCKET && env.STORAGE_ACCESS_KEY && env.STORAGE_SECRET ? "s3" : null;
  if (env.BLOB_READ_WRITE_TOKEN) return "blob";
  return env.FILE_STORE_DIR ? "local" : null;
}

/** Sätts av testerna, som byter lager under körningen. */
function build(kind: StoreKind, env: NodeJS.ProcessEnv): StorageProvider {
  if (kind === "blob") return blobProvider();
  if (kind === "local") return localProvider(env.FILE_STORE_DIR!);
  // Sömmen finns, men lagret är inte byggt än: hellre ett tydligt fel än filer som hamnar på fel ställe.
  throw new Error("Det S3-kompatibla lagret (STORAGE_PROVIDER=s3) är inte byggt än. Se docs/fillagring.md, steg 2.");
}

/** Lagret som filerna ligger i, eller null när inget är uppsatt. */
export function storage(env: NodeJS.ProcessEnv = process.env): StorageProvider | null {
  const kind = storageKind(env);
  return kind ? build(kind, env) : null;
}

/** Är ett lager för kopiorna inställt? Säger inget om att det går att nå. */
export function backupConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  const chosen = (env.BACKUP_PROVIDER ?? "").trim().toLowerCase();
  return (chosen === "local" && !!env.BACKUP_DIR) || (chosen === "s3" && !!(env.BACKUP_ENDPOINT && env.BACKUP_BUCKET && env.BACKUP_ACCESS_KEY && env.BACKUP_SECRET));
}

/** Lagret som kopiorna går till, eller null när inget är uppsatt än. */
export function backupStorage(env: NodeJS.ProcessEnv = process.env): StorageProvider | null {
  const chosen = (env.BACKUP_PROVIDER ?? "").trim().toLowerCase();
  if (chosen === "local" && env.BACKUP_DIR) return localProvider(env.BACKUP_DIR);
  if (chosen === "s3" && env.BACKUP_ENDPOINT && env.BACKUP_BUCKET && env.BACKUP_ACCESS_KEY && env.BACKUP_SECRET) return build("s3", env);
  return null;
}

/**
 * Kopierar det som finns i `from` men saknas i `to`, under `prefix`. Det som redan finns kopieras inte igen, och
 * ingenting tas någonsin bort ur kopian. Det här är den nattliga speglingen: vilka lager det gäller är en
 * inställning. Svarar med hur många filer som kopierades och hur många som redan fanns.
 */
export async function mirror(from: StorageProvider, to: StorageProvider, prefix = "", typeOf: (key: string) => string = () => "application/octet-stream"): Promise<{ copied: number; present: number; failed: string[] }> {
  const out = { copied: 0, present: 0, failed: [] as string[] };
  let cursor: string | null = null;
  do {
    const page = await from.list(prefix, cursor);
    for (const o of page.objects) {
      const have = await to.head(o.key);
      if (have && have.size === o.size) {
        out.present++;
        continue;
      }
      const stream = await from.get(o.key);
      if (!stream) {
        out.failed.push(o.key);
        continue;
      }
      await to.put(o.key, new Uint8Array(await new Response(stream).arrayBuffer()), typeOf(o.key));
      out.copied++;
    }
    cursor = page.cursor;
  } while (cursor);
  return out;
}
