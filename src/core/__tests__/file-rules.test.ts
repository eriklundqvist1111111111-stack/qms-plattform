import { describe, expect, it } from "vitest";
import { FILE_MAX_BYTES, fileProblem, fileSizeText, fileTypeOf, safeFileName, contentMatches, FILE_TYPES } from "../file-rules";

describe("uppladdade filer", () => {
  it("tar emot dokument och bilder, men inget som går att köra och inga webbsidor", () => {
    expect([fileTypeOf("Rutin.pdf"), fileTypeOf("lista.XLSX"), fileTypeOf("bild.jpeg")]).toEqual(["application/pdf", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "image/jpeg"]);
    for (const name of ["sida.html", "skript.js", "program.exe", "bild.svg", "makro.docm", "utan-andelse", "arkiv.zip", ".pdf"]) expect(fileTypeOf(name), name).toBeNull();
  });

  it("gör filnamnet ofarligt, och behåller å, ä och ö", () => {
    expect(safeFileName("Rutin för hämtning.pdf")).toBe("Rutin-för-hämtning.pdf");
    expect(safeFileName("../../etc/passwd")).toBe("passwd");
    expect(safeFileName("C:\\Mappar\\Årets plan (2).DOCX")).toBe("Årets-plan-2.docx");
    expect(safeFileName("<script>.pdf")).toBe("script.pdf");
    expect(safeFileName("???.pdf")).toBe("fil.pdf");
    expect(safeFileName(`${"a".repeat(300)}.pdf`)).toHaveLength(94);
  });

  it("säger varför en fil inte tas emot", () => {
    expect(fileProblem("rutin.pdf", 1200)).toBeNull();
    expect(fileProblem("rutin.pdf", FILE_MAX_BYTES)).toBeNull();
    expect([fileProblem("rutin.pdf", FILE_MAX_BYTES + 1), fileProblem("rutin.pdf", 0), fileProblem("rutin.exe", 10)]).toEqual(["size", "empty", "type"]);
  });

  it("skriver storleken så att den går att läsa", () => {
    expect([fileSizeText(300), fileSizeText(340_000), fileSizeText(2_500_000), fileSizeText(2_500_000, "en")]).toEqual(["1 kB", "332 kB", "2,4 MB", "2.4 MB"]);
  });

  it("innehållet ska stämma med sorten: namnet går att sätta till vad som helst", () => {
    const bytes = (text: string) => new TextEncoder().encode(text);
    const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const exe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]);
    expect(contentMatches("application/pdf", bytes("%PDF-1.7\n"))).toBe(true);
    expect(contentMatches("application/pdf", bytes("<html>"))).toBe(false);
    expect(contentMatches("application/pdf", zip)).toBe(false);
    // Word, Excel, PowerPoint och OpenDocument är zip-filer.
    for (const type of [FILE_TYPES.docx!, FILE_TYPES.xlsx!, FILE_TYPES.pptx!, FILE_TYPES.odt!]) {
      expect(contentMatches(type, zip), type).toBe(true);
      expect(contentMatches(type, bytes("%PDF-1.7")), type).toBe(false);
      expect(contentMatches(type, exe), type).toBe(false);
    }
    expect([contentMatches("image/png", png), contentMatches("image/png", jpeg), contentMatches("image/jpeg", jpeg), contentMatches("image/jpeg", png)]).toEqual([true, false, true, false]);
    // En textfil: vanlig text går bra, men inget program, ingen zip och inget med nollbyte.
    expect(contentMatches("text/plain", bytes("Rutin för hämtning\nåäö"))).toBe(true);
    expect(contentMatches("text/plain", exe)).toBe(false);
    expect(contentMatches("text/plain", zip)).toBe(false);
    expect(contentMatches("text/plain", new Uint8Array([0x7f, 0x45, 0x4c, 0x46]))).toBe(false);
    expect(contentMatches("text/plain", new Uint8Array([0x61, 0x00, 0x62]))).toBe(false);
    // En tom fil är ingenting av det den säger sig vara.
    expect(contentMatches("application/pdf", new Uint8Array())).toBe(false);
  });
});
