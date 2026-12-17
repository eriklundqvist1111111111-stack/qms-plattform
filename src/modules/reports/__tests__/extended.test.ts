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

describe("nivån Utökad: utredningen och uppföljningen", () => {
  it("svaren på Varför? städas: tomma bort, högst fem, och det sista är grundorsaken", async () => {
    const { cleanWhys, rootCause, isInvestigated, MAX_WHYS } = await import("../rules");
    expect(cleanWhys([" Stegen stod snett ", "", "Golvet var halt", null, 3])).toEqual(["Stegen stod snett", "Golvet var halt"]);
    expect(cleanWhys(["1", "2", "3", "4", "5", "6"])).toEqual(["1", "2", "3", "4", "5"]);
    expect(MAX_WHYS).toBe(5);
    expect(cleanWhys(["x".repeat(700)])[0]).toHaveLength(500);
    expect(rootCause(["a", "b", "c"])).toBe("c");
    expect(rootCause([])).toBe("");
    expect(isInvestigated({ whys: ["a"], causeCategory: "routine" })).toBe(true);
    expect(isInvestigated({ whys: [], causeCategory: "routine" })).toBe(false);
    expect(isInvestigated({ whys: ["a"], causeCategory: "" })).toBe(false);
  });

  it("varje sorts orsak har ett namn, på båda språken", async () => {
    const { CAUSE_CATEGORIES, causeCategoryLabel, investigationSchema } = await import("../rules");
    for (const lang of ["sv", "en"] as const) for (const c of CAUSE_CATEGORIES) expect(causeCategoryLabel(c, messages[lang]), c).not.toBe("");
    expect(causeCategoryLabel("", m)).toBe("");
    expect(investigationSchema.safeParse({ causeCategory: "routine" }).success).toBe(true);
    const bad = investigationSchema.safeParse({ causeCategory: "" });
    expect(bad.success ? null : firstError(bad.error, m)).toBe("Välj vad det var för sorts orsak.");
  });

  it("uppföljningen planeras ett antal dagar efter åtgärden, och är dags när dagen är inne", async () => {
    const { followUpDay, followUpDue, FOLLOW_UP_DAYS, followUpDaysSchema, followUpSchema } = await import("../rules");
    expect(FOLLOW_UP_DAYS).toBe(14);
    expect(followUpDay("2026-12-16", 14)).toBe("2026-12-30");
    expect(followUpDay("2026-12-25", 14)).toBe("2027-01-08");
    const at = new Date("2026-12-30");
    expect(followUpDue({ status: "VERIFY", followUpAt: at }, "2026-12-29")).toBe(false);
    expect(followUpDue({ status: "VERIFY", followUpAt: at }, "2026-12-30")).toBe(true);
    expect(followUpDue({ status: "ONGOING", followUpAt: at }, "2026-12-31")).toBe(false);
    expect(followUpDue({ status: "VERIFY", followUpAt: null }, "2026-12-31")).toBe(false);
    expect([followUpDaysSchema.safeParse("14").success, followUpDaysSchema.safeParse("0").success, followUpDaysSchema.safeParse("181").success, followUpDaysSchema.safeParse("två").success]).toEqual([true, false, false, false]);
    expect(followUpSchema.parse({ worked: "no", note: " Hände igen " })).toEqual({ worked: "no", note: "Hände igen" });
    const none = followUpSchema.safeParse({ worked: "" });
    expect(none.success ? null : firstError(none.error, m)).toBe("Välj om åtgärden fungerade.");
  });
});

describe("nivån Utökad: liknande och återkommande ärenden", () => {
  const base = { eventType: "incident", placeId: "p1", subjectKind: "", subjectId: "", refKind: "", refId: "", causeCategory: "routine" };

  it("liknar varandra: samma sak, samma risk, eller samma typ på samma plats eller med samma sorts orsak", async () => {
    const { isSimilar } = await import("../rules");
    expect(isSimilar(base, { ...base })).toBe(true);
    // Samma typ och plats, annan orsak. Samma typ och orsak, annan plats.
    expect(isSimilar(base, { ...base, causeCategory: "equipment" })).toBe(true);
    expect(isSimilar(base, { ...base, placeId: "p2" })).toBe(true);
    // Samma plats och orsak men en annan typ av händelse liknar inte.
    expect(isSimilar(base, { ...base, eventType: "deviation" })).toBe(false);
    expect(isSimilar(base, { ...base, placeId: "p2", causeCategory: "equipment" })).toBe(false);
    // Oklassade ärenden liknar inte varandra bara för att platsen är densamma.
    expect(isSimilar({ ...base, eventType: "" }, { ...base, eventType: "" })).toBe(false);
    // Utan plats och utan orsak finns inget att jämföra.
    expect(isSimilar({ ...base, placeId: null, causeCategory: "" }, { ...base, placeId: null, causeCategory: "" })).toBe(false);
    // Samma leverantör eller samma risk räcker, oavsett typ.
    const supplier = { ...base, eventType: "deviation", placeId: null, causeCategory: "", subjectKind: "suppliers", subjectId: "s1" };
    expect(isSimilar(supplier, { ...supplier, eventType: "complaint" })).toBe(true);
    expect(isSimilar(supplier, { ...supplier, subjectId: "s2" })).toBe(false);
    expect(isSimilar(supplier, { ...supplier, subjectKind: "equipment" })).toBe(false);
    const risk = { ...base, eventType: "", placeId: null, causeCategory: "", refKind: "risks", refId: "r1" };
    expect(isSimilar(risk, { ...risk, eventType: "accident" })).toBe(true);
    expect(isSimilar(risk, { ...risk, refId: "r2" })).toBe(false);
  });

  it("återkommande: minst tre liknande, det här medräknat, inom 90 dagar", async () => {
    const { isRecurring, RECURRING_COUNT, RECURRING_DAYS } = await import("../rules");
    expect([RECURRING_COUNT, RECURRING_DAYS]).toEqual([3, 90]);
    const at = new Date("2026-12-16T10:00:00Z");
    const days = (n: number) => new Date(at.getTime() + n * 86_400_000);
    expect(isRecurring(at, [])).toBe(false);
    expect(isRecurring(at, [days(-10)])).toBe(false);
    expect(isRecurring(at, [days(-10), days(-80)])).toBe(true);
    expect(isRecurring(at, [days(-10), days(-100)])).toBe(false);
    // Också ärenden som kom efter räknas, så att det äldsta ärendet i en serie märks.
    expect(isRecurring(at, [days(5), days(40)])).toBe(true);
  });
});
