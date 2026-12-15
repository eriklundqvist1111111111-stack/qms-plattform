import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { safeFileName, zipFiles } from "../zip";

describe("zip-filer", () => {
  it("filnamn rensas från tecken som inte får finnas", () => {
    expect(safeFileName("ISO 9001:2026")).toBe("ISO 9001 2026");
    expect(safeFileName('  Avvikelser / "nya"?  ')).toBe("Avvikelser nya");
    expect(safeFileName("Året, gjort under perioden")).toBe("Året, gjort under perioden");
    expect(safeFileName("///")).toBe("fil");
    expect(safeFileName("a".repeat(300))).toHaveLength(120);
  });

  it("packar text och bytes i mappar, med svenska tecken i namnen", () => {
    const zip = zipFiles({ "Mapp/Läs mig.txt": "Hej på dig", "Mapp/Kravlistor/Året.html": "<p>ö</p>", "Mapp/data.bin": new Uint8Array([1, 2, 3]) });
    const out = unzipSync(zip);
    expect(Object.keys(out).sort()).toEqual(["Mapp/Kravlistor/Året.html", "Mapp/Läs mig.txt", "Mapp/data.bin"]);
    expect(strFromU8(out["Mapp/Läs mig.txt"]!)).toBe("Hej på dig");
    expect([...out["Mapp/data.bin"]!]).toEqual([1, 2, 3]);
  });
});
