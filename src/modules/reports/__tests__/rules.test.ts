import { describe, expect, it } from "vitest";
import type { AuditEntry } from "../../../core/audit-text";
import { hooks } from "../hooks";
import { messages } from "../messages";
import { avSchema, avState, closeSchema, complaintSchema, excerpt, firstError, fixSchema, kindLabel, linkFixSchema, reportSchema, statusLabel, statusTone, stepsFrom, takeSchema } from "../rules";

const m = messages.sv;

describe("stegen i ett ärende", () => {
  it("ny, pågår, väntar på kontroll och klar, alltid med ett ord", () => {
    expect((["NEW", "ONGOING", "VERIFY", "DONE"] as const).map((s) => statusLabel(s, m))).toEqual(["Ny", "Pågår", "Väntar på kontroll", "Klar"]);
    expect((["NEW", "ONGOING", "VERIFY", "DONE"] as const).map(statusTone)).toEqual(["warn", "brand", "info", "ok"]);
    expect(statusLabel("VERIFY", messages.en)).toBe("Waiting for verification");
  });

  it("varje läge har sina steg", () => {
    expect(stepsFrom("NEW")).toEqual(["take"]);
    expect(stepsFrom("ONGOING")).toContain("fix");
    expect(stepsFrom("VERIFY")).toEqual(["close", "reopen"]);
    expect(stepsFrom("DONE")).toEqual(["reopen"]);
  });
});

describe("det som skickas in", () => {
  const err = <T,>(r: { success: boolean; error?: unknown; data?: T }) => (r.success ? "" : firstError(r.error as never, m));

  it("en rapport behöver bara en mening", () => {
    expect(reportSchema.parse({ text: "  Olja på golvet  " })).toEqual({ text: "Olja på golvet", reporterName: "", placeId: "", sort: "" });
    expect(err(reportSchema.safeParse({ text: "Hm" }))).toBe("Skriv vad som har hänt, minst tre tecken.");
    expect(err(reportSchema.safeParse({ text: "x".repeat(2001) }))).toBe("Skriv vad som har hänt, minst tre tecken.");
    expect(reportSchema.safeParse({ text: "Olja", clientId: "inte-ett-id" }).success).toBe(false);
    expect(reportSchema.parse({ text: "Olja", clientId: "3f2b8c1e-7a4d-4e9b-9c1a-0d5e6f7a8b9c" }).clientId).toBe("3f2b8c1e-7a4d-4e9b-9c1a-0d5e6f7a8b9c");
  });

  it("grundorsak och åtgärd krävs först när ärendet lämnas till kontroll", () => {
    expect(err(takeSchema.safeParse({ responsibleId: "" }))).toBe("Välj en ansvarig.");
    expect(err(fixSchema.safeParse({ cause: " ", fix: "Bytte slangen" }))).toBe("Skriv varför det hände.");
    expect(err(fixSchema.safeParse({ cause: "Läckande slang", fix: "" }))).toBe("Skriv vad som gjordes.");
    expect(fixSchema.parse({ cause: " Läckande slang ", fix: " Bytte slangen " })).toEqual({ cause: "Läckande slang", fix: "Bytte slangen" });
    // Kontrollen får vara tom: det viktiga är att någon har tittat.
    expect(closeSchema.parse({})).toEqual({ verifyNote: "", cause: "" });
  });

  it("en kundreklamation behöver en kund, och den som åtgärdar via länk ett namn", () => {
    expect(err(complaintSchema.safeParse({ customer: " ", orderNo: "4512" }))).toBe("Skriv vilken kund det gäller.");
    expect(complaintSchema.parse({ customer: " Nordbygg AB " })).toEqual({ customer: "Nordbygg AB", orderNo: "" });
    expect(err(linkFixSchema.safeParse({ name: "O", fix: "Bytte packningen" }))).toBe("Skriv ditt namn.");
    expect(err(linkFixSchema.safeParse({ name: "Rör-Olle", fix: " " }))).toBe("Skriv vad som gjordes.");
    // Grundorsaken är frivillig för en utomstående, och krävs i stället när ärendet stängs.
    expect(linkFixSchema.parse({ name: "Rör-Olle", fix: "Bytte packningen" })).toEqual({ name: "Rör-Olle", fix: "Bytte packningen", cause: "" });
    expect(closeSchema.parse({ cause: " Sliten packning " })).toEqual({ verifyNote: "", cause: "Sliten packning" });
    expect(kindLabel("complaint", m)).toBe("Kundreklamation");
    expect(kindLabel("deviation", messages.en)).toBe("Deviation");
  });

  it("en lång text kortas i listor", () => {
    expect(excerpt("Kort text")).toBe("Kort text");
    expect(excerpt("Rad ett\n\nrad två")).toBe("Rad ett rad två");
    expect(excerpt("a".repeat(200), 20)).toBe(`${"a".repeat(19)}…`);
  });
});

describe("ärenden i ändringsloggen", () => {
  const entry = (operation: string, oldData: unknown, newData: unknown, context: unknown = null): AuditEntry => ({ tableName: "Report", operation, oldData, newData, context });
  const base = { id: "r", number: 12, text: "Olja på golvet", placeName: "Verkstaden", reporterName: "", source: "qr", status: "NEW", responsibleId: null, cause: "", fix: "" };

  it("en mening per steg", () => {
    const title = (o: unknown, n: unknown) => hooks.audit!(entry(o ? (n ? "UPDATE" : "DELETE") : "INSERT", o, n), "sv")!.title;
    expect(title(null, base)).toBe("Rapporterade ärende 12");
    expect(title(base, { ...base, status: "ONGOING", responsibleId: "u" })).toBe("Tog hand om ärende 12");
    expect(title({ ...base, status: "ONGOING" }, { ...base, status: "VERIFY" })).toBe("Lämnade ärende 12 till kontroll");
    expect(title({ ...base, status: "VERIFY" }, { ...base, status: "DONE" })).toBe("Stängde ärende 12");
    expect(title({ ...base, status: "DONE" }, { ...base, status: "ONGOING" })).toBe("Öppnade ärende 12 igen");
    expect(title({ ...base, status: "ONGOING" }, { ...base, status: "ONGOING", responsibleId: "v" })).toBe("Ändrade ärende 12");
    expect(title(base, null)).toBe("Tog bort ärende 12");
  });

  it("läget och hur det kom in står i ord, och den ansvariga med namn", () => {
    const t = hooks.audit!(entry("UPDATE", base, { ...base, status: "ONGOING", responsibleId: "u" }, { responsible: "Lena Holm", oldResponsible: null }), "en")!;
    expect(t.title).toBe("Took care of case 12");
    expect(t.after).toMatchObject({ responsible: "Lena Holm" });
    expect(t.hidden).toEqual(expect.arrayContaining(["responsibleId", "clientId", "placeId"]));
    expect(t.show!("status", "VERIFY")).toBe("Waiting for verification");
    expect(t.show!("source", "qr")).toBe("By QR code");
  });

  it("länken till den som åtgärdar: bara att den finns loggas, och inställningarna har sin egen mening", () => {
    const withLink = { ...base, status: "ONGOING", fixLink: true };
    const without = { ...base, status: "ONGOING", fixLink: false };
    expect(hooks.audit!(entry("UPDATE", without, withLink), "sv")!.title).toBe("Skapade en länk till den som åtgärdar ärende 12");
    expect(hooks.audit!(entry("UPDATE", withLink, without), "sv")!.title).toBe("Tog bort länken till ärende 12");
    // Används länken går ärendet till kontroll: det är steget som står i meningen.
    const used = hooks.audit!(entry("UPDATE", withLink, { ...without, status: "VERIFY", fixedByName: "Rör-Olle" }), "sv")!;
    expect(used.title).toBe("Lämnade ärende 12 till kontroll");
    expect(used.show!("fixLink", false)).toBe("Nej");
    expect(hooks.audit!(entry("INSERT", null, { ...base, fixLink: false }), "sv")!.hidden).toContain("fixLink");
    expect(used.show!("kind", "complaint")).toBe("Kundreklamation");
    const settings = hooks.audit!({ tableName: "ReportSettings", operation: "UPDATE", oldData: { verifyByOther: false }, newData: { verifyByOther: true }, context: null }, "sv")!;
    expect(settings.title).toBe("Ändrade inställningarna för avvikelser");
  });

  it("andra tabeller lämnas åt andra", () => {
    expect(hooks.audit!({ tableName: "Document", operation: "INSERT", oldData: null, newData: {}, context: null }, "sv")).toBeNull();
  });
});

describe("Arbetsmiljöverket", () => {
  it("läget: gäller inte, inte bedömt, allvarligt, anmält eller inte allvarligt", () => {
    const day = new Date("2026-12-15T00:00:00Z");
    expect(avState({ kind: "complaint", serious: true, avReportedAt: null })).toBe("none");
    expect(avState({ kind: "deviation", serious: null, avReportedAt: null })).toBe("unassessed");
    expect(avState({ kind: "deviation", serious: true, avReportedAt: null })).toBe("serious");
    expect(avState({ kind: "deviation", serious: true, avReportedAt: day })).toBe("reported");
    expect(avState({ kind: "deviation", serious: false, avReportedAt: null })).toBe("not");
  });

  it("dagen för anmälan kan inte ligga i framtiden", () => {
    const schema = avSchema("2026-12-15");
    expect(schema.safeParse({ reportedAt: "2026-12-15", reference: " AV 2026/123 " }).data).toEqual({ reportedAt: "2026-12-15", reference: "AV 2026/123" });
    expect(schema.safeParse({ reportedAt: "2026-12-14" }).data).toEqual({ reportedAt: "2026-12-14", reference: "" });
    expect(schema.safeParse({ reportedAt: "2026-12-16" }).success).toBe(false);
    expect(schema.safeParse({ reportedAt: "i går" }).success).toBe(false);
  });
});
