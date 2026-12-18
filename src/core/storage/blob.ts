import { del, get, head, list, put } from "@vercel/blob";
import type { ListPage, StorageProvider } from "./provider";

/**
 * Vercel Blob, privat och i Frankfurt: lagret som används i drift i dag (docs/fillagring.md). Nyckeln till
 * lagret (`BLOB_READ_WRITE_TOKEN`) läser biblioteket själv ur miljön.
 */
export function blobProvider(): StorageProvider {
  return {
    name: "blob",
    async put(key, body, contentType) {
      await put(key, Buffer.from(body), { access: "private", addRandomSuffix: false, allowOverwrite: false, contentType });
    },
    async get(key) {
      const found = await get(key, { access: "private", useCache: false });
      return found && found.statusCode === 200 ? found.stream : null;
    },
    async head(key) {
      try {
        return { size: (await head(key)).size };
      } catch {
        return null;
      }
    },
    // Filerna skickas genom appen. Lagret lämnar inte ut några adresser.
    async getSignedUrl() {
      return null;
    },
    async delete(key) {
      await del(key);
    },
    async list(prefix, cursor): Promise<ListPage> {
      const page = await list({ prefix, cursor: cursor ?? undefined, limit: 1000 });
      return { objects: page.blobs.map((b) => ({ key: b.pathname, size: b.size })), cursor: page.hasMore ? (page.cursor ?? null) : null };
    },
  };
}
