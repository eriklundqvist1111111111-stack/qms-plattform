import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { safeKey, type ListPage, type StorageProvider, type StoredObject } from "./provider";

/** Filerna i en mapp på datorn: lokalt och i testerna, där det riktiga lagret inte finns (docs/fillagring.md). */
export function localProvider(dir: string): StorageProvider {
  const root = path.resolve(dir);
  const at = (key: string) => {
    const full = path.resolve(root, key);
    if (!safeKey(key) || !full.startsWith(`${root}${path.sep}`)) throw new Error("Filens plats ligger utanför lagringen.");
    return full;
  };
  async function walk(folder: string, out: StoredObject[]): Promise<void> {
    for (const e of await readdir(folder, { withFileTypes: true }).catch(() => [])) {
      const full = path.join(folder, e.name);
      if (e.isDirectory()) await walk(full, out);
      else out.push({ key: path.relative(root, full).split(path.sep).join("/"), size: (await stat(full)).size });
    }
  }
  return {
    name: "local",
    async put(key, body) {
      const full = at(key);
      await mkdir(path.dirname(full), { recursive: true });
      // Skriver aldrig över: `wx` ger ett fel om filen redan finns.
      await writeFile(full, body, { flag: "wx" });
    },
    async get(key) {
      try {
        return new Blob([new Uint8Array(await readFile(at(key)))]).stream();
      } catch {
        return null;
      }
    },
    async head(key) {
      try {
        return { size: (await stat(at(key))).size };
      } catch {
        return null;
      }
    },
    async getSignedUrl() {
      return null;
    },
    async delete(key) {
      await rm(at(key), { force: true });
    },
    async list(prefix): Promise<ListPage> {
      const all: StoredObject[] = [];
      await walk(root, all);
      return { objects: all.filter((o) => o.key.startsWith(prefix)).sort((a, b) => a.key.localeCompare(b.key)), cursor: null };
    },
  };
}
