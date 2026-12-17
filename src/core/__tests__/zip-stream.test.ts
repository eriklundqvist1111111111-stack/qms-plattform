import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { zipStream, type ZipEntry } from "../zip";

async function* list(entries: ZipEntry[]) {
  for (const e of entries) yield e;
}
const read = async (entries: ZipEntry[]) => unzipSync(new Uint8Array(await new Response(zipStream(list(entries))).arrayBuffer()));
const text = (b: Uint8Array) => new TextDecoder().decode(b);

describe("zip-filen som skickas medan den byggs", () => {
  it("packar text och filer, och går att packa upp igen", async () => {
    const pdf = new Uint8Array(5000).map((_, i) => i % 251);
    const out = await read([{ path: "Mapp/LÄS MIG.txt", data: "Hej åäö\r\n".repeat(500) }, { path: "Mapp/Filer/Rutin.pdf", data: pdf }, { path: "Mapp/tom.json", data: "[]\n" }]);
    expect(Object.keys(out)).toEqual(["Mapp/LÄS MIG.txt", "Mapp/Filer/Rutin.pdf", "Mapp/tom.json"]);
    expect(text(out["Mapp/LÄS MIG.txt"]!)).toBe("Hej åäö\r\n".repeat(500));
    expect(out["Mapp/Filer/Rutin.pdf"]).toEqual(pdf);
    expect(text(out["Mapp/tom.json"]!)).toBe("[]\n");
  });

  it("två filer med samma namn får var sitt, även när bara stora och små bokstäver skiljer", async () => {
    const out = await read([{ path: "a/Rutin.pdf", data: "1" }, { path: "a/rutin.pdf", data: "2" }, { path: "a/Rutin.pdf", data: "3" }, { path: "a/utan", data: "4" }, { path: "a/utan", data: "5" }]);
    expect(Object.keys(out)).toEqual(["a/Rutin.pdf", "a/rutin 2.pdf", "a/Rutin 3.pdf", "a/utan", "a/utan 2"]);
    expect(text(out["a/Rutin 3.pdf"]!)).toBe("3");
  });

  it("en tom export blir en tom zip-fil, och ett fel på vägen avbryter", async () => {
    expect(Object.keys(await read([]))).toEqual([]);
    async function* broken(): AsyncGenerator<ZipEntry> {
      yield { path: "a.txt", data: "1" };
      throw new Error("Databasen svarade inte");
    }
    await expect(new Response(zipStream(broken())).arrayBuffer()).rejects.toThrow("Databasen svarade inte");
  });
});
