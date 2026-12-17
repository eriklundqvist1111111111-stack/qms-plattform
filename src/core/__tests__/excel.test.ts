import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { readFirstSheet, writeSheet, XLSX_MAX_PARTS, xlsxProblem } from "../excel";

describe("Excel in och ut", () => {
  it("det vi skriver går att läsa tillbaka: text, tal, datum och tomma celler", async () => {
    const bytes = writeSheet("Dokument", [{ title: "ID-nummer" }, { title: "Titel", width: 40 }, { title: "Signerad" }, { title: "Månader" }, { title: "Plats" }], [
      ["RUT-012", "Kalibrering & kontroll <mätverktyg>", new Date("2026-01-15T00:00:00Z"), 12, null],
      ["POL-001", '=SUM(A1:A9) "citat"', new Date("2024-02-29T00:00:00Z"), 24, "Ledning / Policyer"],
    ]);
    // En .xlsx-fil är en zip: den börjar med PK.
    expect(String.fromCharCode(bytes[0]!, bytes[1]!)).toBe("PK");
    const rows = await readFirstSheet(bytes);
    expect(rows[0]).toEqual(["ID-nummer", "Titel", "Signerad", "Månader", "Plats"]);
    expect(rows[1]!.slice(0, 2)).toEqual(["RUT-012", "Kalibrering & kontroll <mätverktyg>"]);
    expect(rows[1]![2]).toEqual(new Date("2026-01-15T00:00:00Z"));
    expect(rows[1]![3]).toBe(12);
    expect(rows[1]![4] ?? null).toBeNull();
    // Text som ser ut som en formel kommer tillbaka som text.
    expect(rows[2]![1]).toBe('=SUM(A1:A9) "citat"');
    expect(rows[2]![2]).toEqual(new Date("2024-02-29T00:00:00Z"));
    expect(rows[2]![4]).toBe("Ledning / Policyer");
  });

  it("en fil som inte är Excel går inte att läsa", async () => {
    await expect(readFirstSheet(new TextEncoder().encode("ID;Titel\nRUT-012;Kalibrering"))).rejects.toThrow();
  });

  it("en fil som inte är en Excel-fil, eller som packar upp till något orimligt stort, läses aldrig", async () => {
    const ok = writeSheet("Blad", [{ title: "A" }], [["x"]]);
    expect(xlsxProblem(ok)).toBeNull();
    // Rätt namn räcker inte: innehållet avgör.
    expect(xlsxProblem(strToU8("ID-nummer;Titel"))).toBe("type");
    expect(xlsxProblem(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]))).toBe("type");
    await expect(readFirstSheet(strToU8("<html>"))).rejects.toThrow();
    // Femtio megabyte nollor blir en zip på några tiotal kilobyte: liten att ladda upp, stor att packa upp.
    const bomb = zipSync({ "xl/worksheets/sheet1.xml": new Uint8Array(50 * 1024 * 1024) }, { level: 9 });
    expect(bomb.length).toBeLessThan(200_000);
    expect(xlsxProblem(bomb)).toBe("size");
    await expect(readFirstSheet(bomb)).rejects.toThrow();
    // För många delar är inte heller en vanlig Excel-fil.
    expect(xlsxProblem(zipSync(Object.fromEntries(Array.from({ length: XLSX_MAX_PARTS + 1 }, (_, n) => [`del${n}.xml`, strToU8("x")]))))).toBe("size");
  });
});
