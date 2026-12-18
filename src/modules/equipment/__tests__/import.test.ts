import { describe, expect, it } from "vitest";
import type { Cell } from "@/core/excel";
import { dateOf, fieldTitle, guessInterval, intervalOf, mapHeaders, parseSheet, resultOf, TEMPLATE_FIELDS } from "../import";
import { messages } from "../messages";

const m = messages.sv;
const today = "2026-12-18";
const HEAD = ["Utrustning", "Märkning", "Tillverkare", "Modell", "Serienummer", "Vad", "Hur ofta", "Dag", "Resultat", "Nästa gång", "Utförd av", "Anteckning", "Protokoll"];
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe("inläsning av historik från Excel", () => {
  it("mallens rubriker känns igen på båda språken, och rubriker från andra system också", () => {
    for (const lang of ["sv", "en"] as const) {
      const map = mapHeaders(TEMPLATE_FIELDS.map((f) => fieldTitle(f, messages[lang])));
      expect(map.missing, lang).toEqual([]);
      expect(map.unknown, lang).toEqual([]);
      expect(Object.keys(map.columns), lang).toHaveLength(TEMPLATE_FIELDS.length);
    }
    const other = mapHeaders(["Equipment", "Gage ID", "Calibration Date", "Result", "Next Due", "Technician", "Certificate #", "Location"]);
    expect(other.columns).toEqual({ equipment: 0, tag: 1, doneAt: 2, result: 3, nextAt: 4, by: 5, location: 6 });
    expect(other.unknown).toEqual(["Location"]);
    expect(mapHeaders(["Märkning", "Resultat"]).missing).toEqual(["equipment", "doneAt"]);
  });

  it("datum, resultat och intervall läses som de brukar skrivas", () => {
    expect([dateOf(day("2026-10-14")), dateOf("2026-10-14"), dateOf("2026/10/14"), dateOf("14/Oct/2026"), dateOf("14 okt 2026"), dateOf("8-dec-2026"), dateOf("1 maj 2026")]).toEqual(["2026-10-14", "2026-10-14", "2026-10-14", "2026-10-14", "2026-10-14", "2026-12-08", "2026-05-01"]);
    // Bara siffror i annan ordning kan betyda två olika dagar: läses inte.
    for (const bad of ["03/04/2026", "14/13/2026", "31/feb/2026", "i går", "", 45000, null]) expect(dateOf(bad as Cell), String(bad)).toBeNull();
    expect([resultOf(""), resultOf(null), resultOf("Pass"), resultOf("Godkänd"), resultOf(" OK "), resultOf("Fail"), resultOf("Underkänd")]).toEqual(["ok", "ok", "ok", "ok", "ok", "failed", "failed"]);
    expect(resultOf("Kanske")).toBeNull();
    expect([intervalOf(12), intervalOf("12"), intervalOf("10 dagar"), intervalOf("2 veckor"), intervalOf("3 månader"), intervalOf("1 år"), intervalOf("Every 10 days"), intervalOf("Var 10:e dag")]).toEqual([
      { count: 12, every: "month" }, { count: 12, every: "month" }, { count: 10, every: "day" }, { count: 2, every: "week" }, { count: 3, every: "month" }, { count: 12, every: "month" }, { count: 10, every: "day" }, { count: 10, every: "day" },
    ]);
    expect([intervalOf(""), intervalOf(null)]).toEqual([null, null]);
    for (const bad of ["ofta", "0", "400 dagar", "5 timmar"]) expect(intervalOf(bad), bad).toBe("bad");
    // Saknas intervallet räknas det ut från dagen och nästa gång.
    expect(guessInterval("2026-10-14", "2027-01-14")).toEqual({ count: 3, every: "month" });
    expect(guessInterval("2026-12-08", "2026-12-18")).toEqual({ count: 10, every: "day" });
    expect(guessInterval("2026-12-08", "")).toEqual({ count: 12, every: "month" });
  });

  it("varje rad blir ett tillfälle, och det som saknas fylls i", () => {
    const res = parseSheet([
      HEAD,
      ["Våg", "BA 061", "SAUTER", "RE1614", "RE1614", "Mellanliggande kontroll", "", day("2026-10-14"), "Pass", "14/Jan/2027", "julia@labbet.test", "ID 061a", "Pärm 3"],
      ["Inkubator", "BA 003", "", "", "", "", "10 dagar", "2026-12-08", "", "", "", "", ""],
      [null, null, null],
      ["Inkubator", "BA 003", "", "", "", "", "", "2026-11-28", "Fail", "2026-12-08", "", "Larmade", ""],
    ], m, today);
    if ("fileError" in res) throw new Error(res.fileError);
    expect(res.errors).toEqual([]);
    expect(res.rows).toEqual([
      { line: 2, equipment: "Våg", tag: "BA 061", maker: "SAUTER", model: "RE1614", serial: "RE1614", check: "Mellanliggande kontroll", count: 3, every: "month", doneAt: "2026-10-14", result: "ok", nextAt: "2027-01-14", by: "julia@labbet.test", note: "ID 061a", location: "Pärm 3" },
      { line: 3, equipment: "Inkubator", tag: "BA 003", maker: "", model: "", serial: "", check: "Kalibrering", count: 10, every: "day", doneAt: "2026-12-08", result: "ok", nextAt: "", by: "", note: "", location: "" },
      // Efter ett underkännande finns ingen nästa gång.
      { line: 5, equipment: "Inkubator", tag: "BA 003", maker: "", model: "", serial: "", check: "Kalibrering", count: 10, every: "day", doneAt: "2026-11-28", result: "failed", nextAt: "", by: "", note: "Larmade", location: "" },
    ]);
  });

  it("en rad med fel läses inte in, men de andra gör det, och felet säger vad som är fel", () => {
    const row = (fields: Partial<Record<string, Cell>>) => HEAD.map((h) => ({ Utrustning: "Våg", Dag: "2026-10-14", ...fields })[h] ?? null);
    const res = parseSheet([
      HEAD,
      row({}),
      row({ Utrustning: "" }),
      row({ Dag: "03/04/2026" }),
      row({ Dag: "2026-12-19" }),
      row({ Dag: "2026-10-15", Resultat: "Kanske" }),
      row({ Dag: "2026-10-16", "Nästa gång": "2026-10-16" }),
      row({ Dag: "2026-10-17", "Hur ofta": "ofta" }),
      row({ Dag: "2026-10-18", Anteckning: "x".repeat(1001) }),
      row({}),
    ], m, today);
    if ("fileError" in res) throw new Error(res.fileError);
    expect(res.rows.map((r) => r.line)).toEqual([2]);
    expect(res.errors.map((e) => [e.line, e.text])).toEqual([[3, m.imRowName], [4, m.imRowDate], [5, m.imRowFuture], [6, m.imRowResult], [7, m.imRowNext], [8, m.imRowInterval], [9, m.imRowLong], [10, m.imRowDup]]);
    expect(res.errors[1]!.label).toBe("Våg");
    expect(res.errors[0]!.label).toBe("Rad 3");
  });

  it("en fil utan rubriker, utan rader eller med för många rader stoppas", () => {
    const error = (cells: Cell[][]) => {
      const r = parseSheet(cells, m, today);
      return "fileError" in r ? r.fileError : "";
    };
    expect(error([])).toBe(m.imErrEmpty);
    expect(error([HEAD])).toBe(m.imErrEmpty);
    expect(error([["Märkning", "Dag"], ["A", "2026-01-01"]])).toBe("Hittar inte kolumnen Utrustning. Första raden ska ha rubriker.");
    expect(error([["Utrustning"], ["Våg"]])).toBe("Hittar inte kolumnen Dag. Första raden ska ha rubriker.");
    expect(error([["Utrustning", "Dag"], ...Array.from({ length: 1001 }, () => ["Våg", "2026-01-01"])])).toBe("Filen har fler än 1000 rader. Dela upp den i flera filer.");
  });
});
