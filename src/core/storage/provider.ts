/**
 * Sömmen runt fillagringen (docs/fillagring.md). Allt som läser eller skriver filer går genom en
 * `StorageProvider`, så att lagret kan bytas (Vercel Blob i dag, ett S3-kompatibelt lager som R2 senare) och
 * så att kopior till ett andra lager är en inställning, inte en kodändring.
 *
 * En nyckel (`key`) är filens plats i lagret: den börjar alltid med kundens enhet (src/core/files.ts), går inte
 * att gissa och lämnas aldrig ut. Lagret är privat: ingenting går att läsa utan att gå genom appen.
 */
export type StoredObject = { key: string; size: number };
export type ListPage = { objects: StoredObject[]; cursor: string | null };

export interface StorageProvider {
  /** Lagrets namn, till loggar och ägarsidan: "blob", "local" eller "s3". */
  readonly name: string;
  /** Sparar en fil. En fil som redan finns på nyckeln skrivs inte över. */
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  /** Filens innehåll som en ström, eller null om den inte finns. */
  get(key: string): Promise<ReadableStream<Uint8Array> | null>;
  /** Finns filen, och hur stor är den? Null om den inte finns. */
  head(key: string): Promise<{ size: number } | null>;
  /**
   * En kort, tidsbegränsad adress direkt till filen, för lager som har det. Null när lagret inte har det, eller
   * när appen skickar filen själv (som i dag). Den som anropar har redan kontrollerat att filen hör till den
   * inloggades enhet.
   */
  getSignedUrl(key: string, seconds: number): Promise<string | null>;
  /** Tar bort filen ur lagret för gott. Finns den inte händer inget. */
  delete(key: string): Promise<void>;
  /** Filerna under `prefix`, en sida i taget. `cursor` är svaret från förra sidan. */
  list(prefix: string, cursor?: string | null): Promise<ListPage>;
}

/** Nycklar som pekar ut ur lagret tas aldrig emot. */
export function safeKey(key: string): boolean {
  return key.length > 0 && key.length <= 600 && !key.startsWith("/") && !key.split("/").some((p) => p === "" || p === "." || p === "..");
}
