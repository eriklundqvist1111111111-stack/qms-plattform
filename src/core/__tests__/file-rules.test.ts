import { describe, expect, it } from "vitest";
import { FILE_MAX_BYTES, fileProblem, fileSizeText, fileTypeOf, safeFileName } from "../file-rules";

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
});
