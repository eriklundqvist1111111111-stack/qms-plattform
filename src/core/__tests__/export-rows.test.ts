import { describe, expect, it } from "vitest";
import { exportJson, exportRow, imageExt, isSecretField } from "../export-rows";

describe("exporten av allt: raderna", () => {
  it("hemligheter är aldrig med", () => {
    for (const key of ["passwordHash", "tokenHash", "fixTokenHash", "phoneKeyHash", "codeHash", "secret", "hash", "prevHash", "token"]) expect(isSecretField(key), key).toBe(true);
    for (const key of ["id", "name", "title", "email", "createdAt", "fixLinkUntil", "note"]) expect(isSecretField(key), key).toBe(false);
    expect(exportRow({ id: "a", title: "Byt batteri", fixTokenHash: "abc", phoneKeyHash: null })).toEqual({ id: "a", title: "Byt batteri" });
  });

  it("bilddata skrivs inte i texten, och datum blir ISO-tid", () => {
    const row = { id: "p1", type: "image/png", data: new Uint8Array([1, 2, 3]), createdAt: new Date("2026-12-16T10:00:00Z"), tags: ["a"], extra: { n: 1 }, none: null };
    expect(exportRow(row)).toEqual({ id: "p1", type: "image/png", createdAt: row.createdAt, tags: ["a"], extra: { n: 1 }, none: null });
    expect(JSON.parse(exportJson([row]))).toEqual([{ id: "p1", type: "image/png", createdAt: "2026-12-16T10:00:00.000Z", tags: ["a"], extra: { n: 1 }, none: null }]);
    expect(exportJson([])).toBe("[]\n");
  });

  it("bilder får rätt filändelse", () => {
    expect([imageExt("image/png"), imageExt("image/jpeg"), imageExt("image/webp"), imageExt("text/html")]).toEqual(["png", "jpg", "webp", "bin"]);
  });
});
