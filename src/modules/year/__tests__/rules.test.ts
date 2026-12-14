import { describe, expect, it } from "vitest";
import type { AuditEntry } from "../../../core/audit-text";
import { hooks } from "../hooks";
import { messages } from "../messages";
import { activitySchema, activityStatus, doneSchema, firstError, INTERVALS, intervalLabel } from "../rules";

const m = messages.sv;

describe("läget för en aktivitet", () => {
  it("försenad, i dag, snart och planerad, alltid med ett ord", () => {
    expect(activityStatus("2026-12-08", "2026-12-14", 30, m)).toMatchObject({ kind: "late", days: -6, tone: "danger", label: "Försenad" });
    expect(activityStatus("2026-12-14", "2026-12-14", 30, m)).toMatchObject({ kind: "soon", label: "I dag" });
    expect(activityStatus("2026-12-18", "2026-12-14", 30, m)).toMatchObject({ kind: "soon", days: 4, tone: "brand", label: "Inom 4 dagar" });
    expect(activityStatus("2027-03-01", "2026-12-14", 30, m)).toMatchObject({ kind: "planned", tone: "neutral", label: "Planerad" });
    // Varningstiden avgör var gränsen går.
    expect(activityStatus("2027-01-28", "2026-12-14", 30, m).kind).toBe("planned");
    expect(activityStatus("2027-01-28", "2026-12-14", 60, m).kind).toBe("soon");
  });
});

describe("intervallen", () => {
  it("har ett namn på båda språken", () => {
    expect(INTERVALS.map((n) => intervalLabel(n, m))).toEqual(["Varje månad", "Varannan månad", "Varje kvartal", "Varje halvår", "Varje år", "Vartannat år", "Vart tredje år"]);
    expect(intervalLabel(12, messages.en)).toBe("Every year");
    expect(intervalLabel(5, m)).toBe("Var 5:e månad");
  });
});

describe("det som skickas in", () => {
  it("en aktivitet behöver namn, ett intervall ur listan och ett riktigt datum", () => {
    const ok = activitySchema.parse({ name: "  Skyddsrond ", intervalMonths: "3", nextAt: "2027-01-15" });
    expect(ok).toEqual({ name: "Skyddsrond", intervalMonths: 3, nextAt: "2027-01-15", ownerId: "", note: "" });
    const err = (input: Record<string, string>) => {
      const r = activitySchema.safeParse(input);
      return r.success ? "" : firstError(r.error, m);
    };
    expect(err({ name: " ", intervalMonths: "3", nextAt: "2027-01-15" })).toBe("Skriv vad som ska göras.");
    expect(err({ name: "Rond", intervalMonths: "5", nextAt: "2027-01-15" })).toBe("Välj hur ofta.");
    expect(err({ name: "Rond", intervalMonths: "3", nextAt: "2027-02-30" })).toBe("Fyll i datumet för nästa gång.");
  });

  it("gjord: ett riktigt datum, och en anteckning om man vill", () => {
    expect(doneSchema.parse({ doneAt: "2026-12-14" })).toEqual({ doneAt: "2026-12-14", note: "" });
    const bad = doneSchema.safeParse({ doneAt: "i går" });
    expect(bad.success ? "" : firstError(bad.error, m)).toBe("Fyll i datumet då den gjordes.");
  });
});

describe("Året i ändringsloggen", () => {
  const entry = (tableName: string, operation: string, oldData: unknown, newData: unknown, context: unknown = null): AuditEntry => ({ tableName, operation, oldData, newData, context });
  const act = { id: "a", name: "Skyddsrond", intervalMonths: 3, nextAt: "2026-12-08", ownerId: "u", note: "" };

  it("en ny aktivitet, med den ansvarigas namn och intervallet i ord", () => {
    const t = hooks.audit!(entry("Activity", "INSERT", null, act, { owner: "Lena Holm" }), "sv")!;
    expect(t.title).toBe("Lade till aktiviteten Skyddsrond");
    expect(t.after).toEqual({ owner: "Lena Holm" });
    expect(t.hidden).toContain("ownerId");
    expect(t.show!("intervalMonths", 3)).toBe("Varje kvartal");
    expect(t.show!("nextAt", "2026-12-08T00:00:00+00:00")).toBe("2026-12-08");
  });

  it("gjord: en rad om att den gjordes och en om att nästa gång flyttades", () => {
    const done = hooks.audit!(entry("ActivityCompletion", "INSERT", null, { id: "c", activityId: "a", doneAt: "2026-12-14", note: "Utan anmärkning", userId: "u" }, { activity: "Skyddsrond", user: "Lena Holm" }), "sv")!;
    expect(done.title).toBe("Markerade Skyddsrond som gjord");
    expect(done.after).toEqual({ user: "Lena Holm" });
    const moved = hooks.audit!(entry("Activity", "UPDATE", act, { ...act, nextAt: "2027-03-14" }, { owner: "Lena Holm", oldOwner: "Lena Holm" }), "sv")!;
    expect(moved.title).toBe("Nästa gång för Skyddsrond flyttades");
    const changed = hooks.audit!(entry("Activity", "UPDATE", act, { ...act, ownerId: "v" }, { owner: "Johan Berg", oldOwner: "Lena Holm" }), "en")!;
    expect(changed.title).toBe("Changed the activity Skyddsrond");
    expect(changed.before).toEqual({ owner: "Lena Holm" });
  });

  it("andra tabeller lämnas åt andra", () => {
    expect(hooks.audit!(entry("Document", "INSERT", null, {}), "sv")).toBeNull();
  });
});
