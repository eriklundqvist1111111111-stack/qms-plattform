import { describe, expect, it } from "vitest";
import { messages } from "../messages";
import { classifySchema, dismissSchema, dueFor, EVENT_TYPES, eventTypeLabel, firstError, isLate, SERIOUS_TYPES, SEVERITIES, SEVERITY_DAYS, severityLabel, severityTone } from "../rules";

const m = messages.sv;

describe("nivån Utökad: klassningen", () => {
  it("varje typ och varje allvarlighet har ett namn, på båda språken", () => {
    for (const lang of ["sv", "en"] as const) {
      for (const t of EVENT_TYPES) expect(eventTypeLabel(t, messages[lang]), t).not.toBe("");
      for (const s of SEVERITIES) expect(severityLabel(s, messages[lang]), s).not.toBe("");
    }
    expect(EVENT_TYPES.map((t) => eventTypeLabel(t, m))).toEqual(["Avvikelse", "Kundklagomål", "Riskobservation", "Tillbud", "Allvarligt tillbud", "Olycka", "Allvarlig olycka"]);
    expect(SEVERITIES.map((s) => severityLabel(s, m))).toEqual(["Låg", "Medel", "Hög", "Kritisk"]);
    // Ett oklassat ärende, eller ett okänt värde, har inget namn.
    expect([eventTypeLabel("", m), eventTypeLabel("okänt", m), severityLabel("", m)]).toEqual(["", "", ""]);
    expect(SEVERITIES.map(severityTone)).toEqual(["neutral", "info", "warn", "danger"]);
  });

  it("allvarligheten bestämmer dagen då ärendet ska vara klart", () => {
    expect(SEVERITY_DAYS).toEqual({ low: 30, medium: 14, high: 7, critical: 1 });
    expect(dueFor("low", "2026-12-16")).toBe("2027-01-15");
    expect(dueFor("medium", "2026-12-16")).toBe("2026-12-30");
    expect(dueFor("high", "2026-12-28")).toBe("2027-01-04");
    expect(dueFor("critical", "2026-12-31")).toBe("2027-01-01");
    expect(dueFor("critical", "2028-02-28")).toBe("2028-02-29");
  });

  it("ett ärende är försenat när dagen har gått och det inte är klart", () => {
    const due = new Date("2026-12-20");
    expect(isLate({ status: "ONGOING", dueDate: due }, "2026-12-20")).toBe(false);
    expect(isLate({ status: "ONGOING", dueDate: due }, "2026-12-21")).toBe(true);
    expect(isLate({ status: "VERIFY", dueDate: due }, "2026-12-21")).toBe(true);
    expect(isLate({ status: "DONE", dueDate: due }, "2026-12-21")).toBe(false);
    expect(isLate({ status: "ONGOING", dueDate: null }, "2026-12-21")).toBe(false);
  });

  it("allvarligt tillbud och allvarlig olycka ska anmälas, inte de andra", () => {
    expect(SERIOUS_TYPES).toEqual(["serious_incident", "serious_accident"]);
  });

  it("klassningen kräver typ och allvarlighet, och avfärdandet en orsak", () => {
    expect(classifySchema.parse({ eventType: "incident", severity: "high" })).toEqual({ eventType: "incident", severity: "high", responsibleId: "" });
    const bad = (input: unknown) => { const r = classifySchema.safeParse(input); return r.success ? null : firstError(r.error, m); };
    expect(bad({ eventType: "", severity: "high" })).toBe("Välj typ av händelse.");
    expect(bad({ eventType: "dödsfall", severity: "high" })).toBe("Välj typ av händelse.");
    expect(bad({ eventType: "incident", severity: "" })).toBe("Välj allvarlighet.");
    expect(bad({ eventType: "incident", severity: "enorm" })).toBe("Välj allvarlighet.");
    expect(dismissSchema.parse({ reason: "  Skickad av misstag  " })).toEqual({ reason: "Skickad av misstag" });
    const none = dismissSchema.safeParse({ reason: " " });
    expect(none.success ? null : firstError(none.error, m)).toBe("Skriv varför ärendet avfärdas.");
  });
});
