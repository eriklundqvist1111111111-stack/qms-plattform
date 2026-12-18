import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { backupConfigured, mirror, storageKind } from "../storage";
import { localProvider } from "../storage/local";
import { safeKey } from "../storage/provider";

// Sömmen runt fillagringen (docs/fillagring.md): lagret väljs med miljövariabler, och kopian till ett andra
// lager går genom samma gränssnitt. Mappen på datorn står in för det riktiga lagret.
const bytes = (s: string) => new TextEncoder().encode(s);
const text = async (s: ReadableStream<Uint8Array> | null) => (s ? new TextDecoder().decode(await new Response(s).arrayBuffer()) : null);
const dir = () => mkdtemp(path.join(tmpdir(), "qms-lager-"));

describe("fillagringens söm", () => {
  it("lagret väljs med miljövariabler, och ingenting är valt utan dem", () => {
    const env = (e: Record<string, string>) => e as unknown as NodeJS.ProcessEnv;
    expect(storageKind(env({}))).toBeNull();
    expect(storageKind(env({ FILE_STORE_DIR: "/tmp/x" }))).toBe("local");
    expect(storageKind(env({ BLOB_READ_WRITE_TOKEN: "t", FILE_STORE_DIR: "/tmp/x" }))).toBe("blob");
    expect(storageKind(env({ STORAGE_PROVIDER: "local", BLOB_READ_WRITE_TOKEN: "t", FILE_STORE_DIR: "/tmp/x" }))).toBe("local");
    // Ett valt lager som inte är inställt ger inget lager, i stället för att filer hamnar någon annanstans.
    expect(storageKind(env({ STORAGE_PROVIDER: "s3", BLOB_READ_WRITE_TOKEN: "t" }))).toBeNull();
    expect(storageKind(env({ STORAGE_PROVIDER: "s3", STORAGE_ENDPOINT: "https://x", STORAGE_BUCKET: "b", STORAGE_ACCESS_KEY: "k", STORAGE_SECRET: "s" }))).toBe("s3");
    expect(backupConfigured(env({}))).toBe(false);
    expect(backupConfigured(env({ BACKUP_PROVIDER: "s3", BACKUP_BUCKET: "b" }))).toBe(false);
    expect(backupConfigured(env({ BACKUP_PROVIDER: "local", BACKUP_DIR: "/tmp/k" }))).toBe(true);
  });

  it("en nyckel som pekar ut ur lagret tas inte emot", async () => {
    for (const ok of ["enhet/dokument/v1/abc/Rutin.pdf", "a/b"]) expect(safeKey(ok), ok).toBe(true);
    for (const bad of ["", "/etc/passwd", "a/../b", "a//b", "a/./b", "../x"]) expect(safeKey(bad), bad).toBe(false);
    const store = localProvider(await dir());
    await expect(store.put("../utanfor.txt", bytes("x"), "text/plain")).rejects.toThrow();
    expect(await store.get("../utanfor.txt")).toBeNull();
  });

  it("spara, läsa, lista och ta bort, och en fil skrivs aldrig över", async () => {
    const store = localProvider(await dir());
    await store.put("enhet-a/dokument/v1/Rutin.pdf", bytes("ett"), "application/pdf");
    await store.put("enhet-a/utrustning/r1/Rapport.pdf", bytes("två!"), "application/pdf");
    await store.put("enhet-b/dokument/v9/Annan.pdf", bytes("tre"), "application/pdf");
    await expect(store.put("enhet-a/dokument/v1/Rutin.pdf", bytes("ändrad"), "application/pdf")).rejects.toThrow();
    expect(await text(await store.get("enhet-a/dokument/v1/Rutin.pdf"))).toBe("ett");
    expect(await store.head("enhet-a/utrustning/r1/Rapport.pdf")).toEqual({ size: 5 });
    expect(await store.head("finns/inte")).toBeNull();
    expect(await store.getSignedUrl("enhet-a/dokument/v1/Rutin.pdf", 60)).toBeNull();
    // Listan går på början av nyckeln: en enhets filer för sig.
    expect((await store.list("enhet-a/")).objects).toEqual([{ key: "enhet-a/dokument/v1/Rutin.pdf", size: 3 }, { key: "enhet-a/utrustning/r1/Rapport.pdf", size: 5 }]);
    expect((await store.list("")).objects).toHaveLength(3);
    await store.delete("enhet-a/dokument/v1/Rutin.pdf");
    await store.delete("enhet-a/dokument/v1/Rutin.pdf");
    expect(await store.get("enhet-a/dokument/v1/Rutin.pdf")).toBeNull();
  });

  it("kopian till ett andra lager tar det som saknas, och tar aldrig bort något", async () => {
    const primary = localProvider(await dir());
    const backup = localProvider(await dir());
    await primary.put("a/1.pdf", bytes("ett"), "application/pdf");
    await primary.put("a/2.pdf", bytes("två"), "application/pdf");
    expect(await mirror(primary, backup)).toEqual({ copied: 2, present: 0, failed: [] });
    // En gång till: inget kopieras. En ny fil kommer med, och en som tas bort i det första lagret ligger kvar i kopian.
    await primary.put("b/3.pdf", bytes("tre"), "application/pdf");
    await primary.delete("a/1.pdf");
    expect(await mirror(primary, backup)).toEqual({ copied: 1, present: 1, failed: [] });
    expect((await backup.list("")).objects.map((o) => o.key)).toEqual(["a/1.pdf", "a/2.pdf", "b/3.pdf"]);
    expect(await text(await backup.get("a/1.pdf"))).toBe("ett");
    // Bara en del av lagret.
    expect(await mirror(primary, localProvider(await dir()), "b/")).toEqual({ copied: 1, present: 0, failed: [] });
  });
});
