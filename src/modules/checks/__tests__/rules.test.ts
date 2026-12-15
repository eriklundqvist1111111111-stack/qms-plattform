import { describe, expect, it } from "vitest";
import type { AuditEntry } from "../../../core/audit-text";
import { hooks } from "../hooks";
import { messages } from "../messages";
import { checklistSchema, checkStatus, firstError, INTERVALS, intervalLabel, isDaily, nextDate, parseItems, readAnswers, readResults, resultText, summary, type Result } from "../rules";

const m = messages.sv;
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

describe("hur ofta och nästa gång", () => {
  it("varje intervall har ett namn, och nästa gång räknas från dagen då kontrollen gjordes", () => {
    expect(INTERVALS.map((i) => intervalLabel(i, m))).toEqual(["Varje dag", "Varje vecka", "Varannan vecka", "Varje månad", "Varje kvartal", "Varje halvår", "Varje år"]);
    expect(nextDate("2026-12-14", "d1")).toBe("2026-12-15");
    expect(nextDate("2026-12-31", "d1")).toBe("2027-01-01");
    expect(nextDate("2026-12-14", "w1")).toBe("2026-12-21");
    expect(nextDate("2026-12-28", "w2")).toBe("2027-01-11");
    expect(nextDate("2026-01-31", "m1")).toBe("2026-02-28");
    expect(nextDate("2026-12-14", "m3")).toBe("2027-03-14");
    expect(nextDate("2026-12-14", "m12")).toBe("2027-12-14");
  });

  it("läget står med ett ord och följer varningstiden", () => {
    expect(checkStatus("2026-12-10", "2026-12-14", 30, m)).toMatchObject({ kind: "late", label: "Försenad", tone: "danger" });
    expect(checkStatus("2026-12-16", "2026-12-14", 30, m)).toMatchObject({ kind: "soon", label: "Inom 2 dagar" });
    expect(checkStatus("2027-03-01", "2026-12-14", 30, m)).toMatchObject({ kind: "planned", label: "Planerad" });
    expect(checkStatus("2026-12-15", "2026-12-14", 30, m)).toMatchObject({ kind: "soon", label: "I morgon" });
    expect(checkStatus("2026-12-14", "2026-12-14", 30, m)).toMatchObject({ kind: "soon", label: "I dag" });
  });

  it("en kontroll som görs varje dag blir aldrig försenad: den som missades ska göras i dag", () => {
    expect(isDaily("d1")).toBe(true);
    expect(["w1", "m1", ""].map(isDaily)).toEqual([false, false, false]);
    expect(checkStatus("2026-12-10", "2026-12-14", 30, m, "d1")).toMatchObject({ kind: "soon", days: 0, label: "I dag", tone: "brand" });
    expect(checkStatus("2026-12-14", "2026-12-14", 30, m, "d1")).toMatchObject({ kind: "soon", label: "I dag" });
    expect(checkStatus("2026-12-15", "2026-12-14", 30, m, "d1")).toMatchObject({ kind: "soon", label: "I morgon" });
    // Också när varningstiden är noll dagar.
    expect(checkStatus("2026-12-15", "2026-12-14", 0, m, "d1")).toMatchObject({ kind: "soon", label: "I morgon" });
    // Samma datum på en kontroll som görs varje vecka är försenat.
    expect(checkStatus("2026-12-10", "2026-12-14", 30, m, "w1").kind).toBe("late");
  });
});

describe("checklistan", () => {
  it("punkterna skrivs en per rad, utan tomma rader och dubbletter", () => {
    expect(parseItems(" Nödutgången är fri \n\n  Släckaren   är plomberad\nnödutgången är fri\r\nBelysningen är hel")).toEqual(["Nödutgången är fri", "Släckaren är plomberad", "Belysningen är hel"]);
  });

  it("behöver ett namn, ett intervall ur listan, ett riktigt datum och minst en punkt", () => {
    const ok = checklistSchema.parse({ name: " Skyddsrond ", interval: "m3", nextAt: "2027-01-15", items: "A\nB", viaQr: "1" });
    expect(ok).toEqual({ name: "Skyddsrond", note: "", interval: "m3", nextAt: "2027-01-15", ownerId: "", placeId: "", viaQr: true, items: ["A", "B"] });
    const err = (input: Record<string, string>) => {
      const r = checklistSchema.safeParse({ name: "Rond", interval: "m1", nextAt: "2027-01-15", items: "A", ...input });
      return r.success ? "" : firstError(r.error, m);
    };
    expect(err({ name: " " })).toBe("Skriv vad som ska kontrolleras.");
    expect(err({ interval: "m5" })).toBe("Välj hur ofta.");
    expect(err({ nextAt: "2027-02-30" })).toBe("Fyll i datumet för nästa gång.");
    expect(err({ items: " \n " })).toBe("Skriv minst en punkt att kontrollera.");
    expect(err({ items: Array.from({ length: 61 }, (_, i) => `Punkt ${i}`).join("\n") })).toBe("Högst 60 punkter, och högst 200 tecken per punkt.");
    expect(checklistSchema.parse({ name: "Rond", interval: "m1", nextAt: "2027-01-15", items: "A" }).viaQr).toBe(false);
  });
});

describe("svaren", () => {
  const items = ["Nödutgången är fri", "Släckaren är plomberad", "Belysningen är hel"];

  it("punkterna kommer från checklistan, och alla ska ha ett svar", () => {
    expect(readAnswers(items, form({ a0: "ok", a2: "na" }))).toEqual({ missing: 1 });
    expect(readAnswers(items, form({ a0: "ok", a1: "kanske", a2: "na" }))).toEqual({ missing: 1 });
    // Det webbläsaren skickar om punkternas text spelar ingen roll, och extra fält läses inte.
    const r = readAnswers(items, form({ a0: "ok", n0: "skrivs inte", a1: "issue", n1: "  Plomberingen är bruten ", a2: "na", a3: "issue", text1: "Något annat" }));
    expect(r).toEqual({
      results: [
        { text: "Nödutgången är fri", result: "ok", note: "" },
        { text: "Släckaren är plomberad", result: "issue", note: "Plomberingen är bruten" },
        { text: "Belysningen är hel", result: "na", note: "" },
      ],
    });
  });

  it("protokollet räknas och skrivs i en rad", () => {
    const results: Result[] = [{ text: "A", result: "ok", note: "" }, { text: "B", result: "issue", note: "" }, { text: "C", result: "na", note: "" }, { text: "D", result: "ok", note: "" }];
    expect(summary(results)).toEqual({ ok: 2, issue: 1, na: 1 });
    expect(resultText(results, m)).toBe("2 OK, 1 brist, 1 gäller inte");
    expect(resultText([...results, { text: "E", result: "issue", note: "" }], messages.en)).toBe("2 OK, 2 issues, 1 not applicable");
    // Det som ligger i databasen läses försiktigt: går det inte att tolka blir protokollet tomt, inget kraschar.
    expect(readResults(results)).toEqual(results);
    expect(readResults([{ text: "A", result: "trasigt" }])).toEqual([]);
    expect(readResults(null)).toEqual([]);
  });
});

describe("kontroller i ändringsloggen", () => {
  const entry = (tableName: string, operation: string, oldData: unknown, newData: unknown, context: unknown = null): AuditEntry => ({ tableName, operation, oldData, newData, context });
  const list = { id: "c", name: "Skyddsrond", note: "", items: ["A", "B"], interval: "m3", nextAt: "2026-12-20", ownerId: "u", placeId: "p", viaQr: false, active: true };

  it("checklistan: upplagd, ändrad, flyttad och avstängd", () => {
    const added = hooks.audit!(entry("Checklist", "INSERT", null, list, { owner: "Lena Holm", place: "Verkstaden" }), "sv")!;
    expect(added.title).toBe("Lade upp checklistan Skyddsrond");
    expect(added.after).toEqual({ owner: "Lena Holm", place: "Verkstaden" });
    expect(added.show!("items", ["A", "B"])).toBe("A · B");
    expect(added.show!("interval", "m3")).toBe("Varje kvartal");
    expect(hooks.audit!(entry("Checklist", "UPDATE", list, { ...list, nextAt: "2027-03-14" }), "sv")!.title).toBe("Nästa gång för kontrollen Skyddsrond flyttades");
    expect(hooks.audit!(entry("Checklist", "UPDATE", list, { ...list, items: ["A", "B", "C"] }), "sv")!.title).toBe("Ändrade checklistan Skyddsrond");
    expect(hooks.audit!(entry("Checklist", "UPDATE", list, { ...list, active: false }), "sv")!.title).toBe("Stängde av checklistan Skyddsrond");
    expect(hooks.audit!(entry("Checklist", "UPDATE", { ...list, active: false }, list), "en")!.title).toBe("Switched the checklist Skyddsrond on again");
  });

  it("protokollet står i en rad, med bristerna i klartext", () => {
    const results: Result[] = [{ text: "Nödutgången är fri", result: "ok", note: "" }, { text: "Släckaren är plomberad", result: "issue", note: "Bruten plombering", issue: { kind: "reports", id: "r", label: "Ärende 12" } }];
    const t = hooks.audit!(entry("CheckRun", "INSERT", null, { id: "x", checklistId: "c", checklistName: "Skyddsrond", doneById: "u", source: "qr", results }, { doneBy: "Lena Holm" }), "sv")!;
    expect(t.title).toBe("Gjorde kontrollen Skyddsrond");
    expect(t.show!("results", results)).toBe("1 OK, 1 brist, 0 gäller inte: Släckaren är plomberad (Bruten plombering)");
    expect(t.show!("source", "qr")).toBe("Via QR-kod");
    expect(t.after).toEqual({ doneBy: "Lena Holm" });
    expect(hooks.audit!(entry("Report", "INSERT", null, {}), "sv")).toBeNull();
  });
});
