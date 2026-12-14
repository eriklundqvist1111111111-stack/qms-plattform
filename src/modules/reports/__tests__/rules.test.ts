import { describe, expect, it } from "vitest";
import type { AuditEntry } from "../../../core/audit-text";
import { hooks } from "../hooks";
import { messages } from "../messages";
import { closeSchema, excerpt, firstError, fixSchema, reportSchema, statusLabel, statusTone, stepsFrom, takeSchema } from "../rules";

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
    expect(reportSchema.parse({ text: "  Olja på golvet  " })).toEqual({ text: "Olja på golvet", reporterName: "", placeId: "" });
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
    expect(closeSchema.parse({})).toEqual({ verifyNote: "" });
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

  it("andra tabeller lämnas åt andra", () => {
    expect(hooks.audit!({ tableName: "Document", operation: "INSERT", oldData: null, newData: {}, context: null }, "sv")).toBeNull();
  });
});
