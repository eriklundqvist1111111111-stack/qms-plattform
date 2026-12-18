import { describe, expect, it } from "vitest";
import type { AuditEntry } from "@/core/audit-text";
import { placeholders } from "@/core/i18n";
import { contentProblems, type EquipmentContent } from "../content";
import { DEFAULT_CONTENT } from "../defaults";
import { hooks } from "../hooks";
import { messages } from "../messages";
import { addInterval, checkEditSchema, checkSchema, checkState, countLinked, dueCounts, equipmentSchema, everyText, firstError, firstField, isBlocking, isLate, label, nextFor, recordSchema, warnFor } from "../rules";
import { statusLine, statusWord } from "../status";

const m = messages.sv;
const c = DEFAULT_CONTENT;
const today = "2026-12-15";
const now = new Date("2026-12-15T10:00:00Z");

describe("modulens innehåll", () => {
  it("är i ordning: tre förslag, där kalibrering och besiktning spärrar", () => {
    expect(contentProblems(c)).toEqual([]);
    expect(c.checks.map((x) => [x.key, x.blocks ?? false])).toEqual([["kalibrering", true], ["service", false], ["besiktning", true]]);
  });

  it("hittar dubbla nycklar och saknad text", () => {
    const bad: EquipmentContent = { checks: [c.checks[0]!, c.checks[0]!, { key: "x y", name: { sv: "Bara svenska", en: "" } }] };
    const problems = contentProblems(bad).join("\n");
    for (const part of ["(kalibrering)", "(x y)", "förslaget x y saknar namn"]) expect(problems).toContain(part);
  });

  it("texterna har samma platshållare på båda språken", () => {
    for (const key of Object.keys(messages.sv) as (keyof typeof messages.sv)[]) expect(placeholders(messages.en[key]), key).toEqual(placeholders(messages.sv[key]));
  });
});

describe("det som skickas in", () => {
  it("en utrustning behöver bara ett namn, och visas med sin märkning", () => {
    expect(equipmentSchema.parse({ name: "  Skjutmått ", tag: " M-001 " })).toEqual({ name: "Skjutmått", tag: "M-001", placeId: "", note: "", maker: "", model: "", serial: "", ownerId: "" });
    expect(equipmentSchema.parse({ name: "Våg", maker: " SAUTER ", model: "RE1614", serial: "BA 061" })).toMatchObject({ maker: "SAUTER", model: "RE1614", serial: "BA 061" });
    const bad = equipmentSchema.safeParse({ name: "S" });
    expect(bad.success ? "" : firstError(bad.error, m)).toBe(m.errName);
    expect(label({ name: "Skjutmått", tag: "M-001" })).toBe("Skjutmått (M-001)");
    expect(label({ name: "Bandsåg", tag: "" })).toBe("Bandsåg");
  });

  it("det som görs regelbundet har ett namn och ett intervall i månader", () => {
    const schema = checkSchema(today);
    expect(schema.parse({ name: "Kalibrering", months: "12", blocks: "1", lastAt: "2026-06-01" })).toEqual({ name: "Kalibrering", months: 12, every: "month", blocks: true, lastAt: "2026-06-01" });
    expect(schema.parse({ name: "Service", months: "6" })).toEqual({ name: "Service", months: 6, every: "month", blocks: false, lastAt: "" });
    const error = (fields: Record<string, unknown>) => {
      const r = schema.safeParse({ name: "Service", months: "12", ...fields });
      return r.success ? "" : firstError(r.error, m);
    };
    expect(error({ name: "" })).toBe(m.errCheckName);
    for (const bad of ["", "0", "121", "1.5", "ofta", "1000"]) expect(error({ months: bad }), bad).toBe(m.errMonths);
    expect(error({ lastAt: "2026-12-16" })).toBe(m.errLastAt);
    expect(error({ lastAt: "igår" })).toBe(m.errLastAt);
    expect(checkEditSchema.parse({ name: "Service", months: "24" })).toEqual({ name: "Service", months: 24, every: "month", blocks: false });
  });

  it("intervallet kan räknas i dagar, veckor eller månader, med ett tak för varje", () => {
    const schema = checkSchema(today);
    expect(schema.parse({ name: "Mellanliggande kontroll", months: "10", every: "day" })).toMatchObject({ months: 10, every: "day" });
    expect(schema.parse({ name: "Rengöring", months: "2", every: "week" })).toMatchObject({ months: 2, every: "week" });
    const bad = (months: string, every: string) => {
      const r = schema.safeParse({ name: "Kontroll", months, every });
      return r.success ? "" : `${firstError(r.error, m)}|${firstField(r.error)}`;
    };
    expect(bad("365", "day")).toBe("");
    expect(bad("366", "day")).toBe(`${m.errMonths}|months`);
    expect(bad("105", "week")).toBe(`${m.errMonths}|months`);
    expect(bad("121", "month")).toBe(`${m.errMonths}|months`);
    expect(schema.safeParse({ name: "Kontroll", months: "3", every: "år" }).success).toBe(false);
    // Nästa gång räknas i samma sort.
    expect(addInterval("2026-12-08", 10, "day")).toBe("2026-12-18");
    expect(addInterval("2026-12-25", 2, "week")).toBe("2027-01-08");
    expect(addInterval("2026-10-14", 3, "month")).toBe("2027-01-14");
    expect(nextFor("2026-12-08", 10, "ok", "", "day")).toBe("2026-12-18");
    expect(nextFor("2026-12-08", 10, "ok", "2026-12-20", "day")).toBe("2026-12-20");
    expect(nextFor("2026-12-08", 10, "failed", "", "day")).toBeNull();
    expect([everyText(10, "day", m), everyText(1, "day", m), everyText(2, "week", m), everyText(1, "week", m), everyText(12, "month", m), everyText(1, "month", m)]).toEqual(["Var 10:e dag", "Varje dag", "Var 2:e vecka", "Varje vecka", "Var 12:e månad", "Varje månad"]);
    expect(everyText(3, "day", messages.en)).toBe("Every 3 days");
  });

  it("korta intervall varnar inte för tidigt: högst halva intervallet i förväg", () => {
    expect(warnFor(30, 12, "month")).toBe(30);
    expect(warnFor(30, 1, "month")).toBe(15);
    expect(warnFor(30, 10, "day")).toBe(5);
    expect(warnFor(30, 1, "day")).toBe(1);
    expect(warnFor(7, 2, "week")).toBe(7);
  });

  it("översikten räknar varje sak en gång: försenat, i dag, i morgon, inom 7 dagar, inom 30 dagar och i ordning", () => {
    const row = (kind: "valid" | "soon" | "expired" | "failed" | "missing", next: string | null, late = false) => ({ kind, next, late });
    const counts = dueCounts([
      row("expired", "2026-12-14", true), row("failed", null, true), row("missing", null, true),
      row("soon", "2026-12-15"), row("soon", "2026-12-16"), row("soon", "2026-12-17"), row("soon", "2026-12-22"),
      row("soon", "2026-12-23"), row("valid", "2027-01-14"), row("valid", "2027-01-15"), row("valid", null), row("missing", null),
    ], today);
    expect(counts).toEqual({ late: 3, today: 1, tomorrow: 1, week: 2, month: 2, ok: 2 });
  });

  it("ett tillfälle kan inte ligga i framtiden, och ett underkännande behöver en anteckning", () => {
    const schema = recordSchema(today);
    const error = (fields: Record<string, unknown>) => {
      const r = schema.safeParse({ doneAt: today, result: "ok", ...fields });
      return r.success ? "" : firstError(r.error, m);
    };
    expect(error({})).toBe("");
    expect(error({ doneAt: "2026-12-16" })).toBe(m.errDoneAt);
    expect(error({ result: "kanske" })).toBe(m.errResult);
    expect(error({ nextAt: today })).toBe(m.errNextAt);
    expect(error({ nextAt: "2027-06-01" })).toBe("");
    expect(error({ result: "failed" })).toBe(m.errNote);
    expect(error({ result: "failed", note: "Visar 0,05 mm fel." })).toBe("");
  });
});

describe("läget och spärren", () => {
  it("nästa gång räknas från dagen och intervallet, om inget annat väljs", () => {
    expect(nextFor("2026-01-31", 1, "ok")).toBe("2026-02-28");
    expect(nextFor("2026-06-01", 12, "ok")).toBe("2027-06-01");
    expect(nextFor("2026-06-01", 12, "ok", "2026-09-01")).toBe("2026-09-01");
    // Efter ett underkännande gäller ingenting förrän det är gjort om.
    expect(nextFor("2026-06-01", 12, "failed", "2026-09-01")).toBeNull();
  });

  it("läget är inte gjord, underkänd, i ordning, snart dags eller har gått ut", () => {
    expect(checkState(null, today, 30)).toEqual({ kind: "missing", next: null });
    expect(checkState({ result: "failed", nextAt: null }, today, 30)).toEqual({ kind: "failed", next: null });
    expect(checkState({ result: "ok", nextAt: "2027-06-01" }, today, 30)).toEqual({ kind: "valid", next: "2027-06-01" });
    expect(checkState({ result: "ok", nextAt: "2027-01-05" }, today, 30).kind).toBe("soon");
    // Sista dagen räknas som i tid.
    expect(checkState({ result: "ok", nextAt: today }, today, 30).kind).toBe("soon");
    expect(checkState({ result: "ok", nextAt: "2026-12-14" }, today, 30).kind).toBe("expired");
  });

  it("bara det som är märkt så spärrar, när det inte är i ordning", () => {
    const state = (kind: "valid" | "soon" | "expired" | "failed" | "missing") => ({ kind, next: null });
    expect((["valid", "soon", "expired", "failed", "missing"] as const).map((k) => isBlocking({ blocks: true, state: state(k) }))).toEqual([false, false, true, true, true]);
    expect((["expired", "failed", "missing"] as const).map((k) => isBlocking({ blocks: false, state: state(k) }))).toEqual([false, false, false]);
    // Det som aldrig är gjort räknas som försenat bara när det spärrar.
    expect([isLate("missing", true), isLate("missing", false), isLate("expired", false), isLate("failed", false), isLate("soon", true)]).toEqual([true, false, true, true, false]);
  });

  it("läget visas med ord och i en mening", () => {
    expect((["valid", "soon", "expired", "failed", "missing"] as const).map((k) => statusWord(k, m))).toEqual(["I ordning", "Snart dags", "Har gått ut", "Underkänd", "Inte gjord"]);
    expect(statusLine({ kind: "valid", next: "2027-06-01" }, "2026-06-01", m, now, "sv")).toBe("Nästa senast 1 juni 2027.");
    expect(statusLine({ kind: "expired", next: "2026-11-01" }, "2025-11-01", m, now, "sv")).toBe("Skulle ha gjorts senast 1 nov.");
    expect(statusLine({ kind: "failed", next: null }, "2026-12-10", m, now, "sv")).toBe("Underkänd 10 dec. Gör om den.");
    expect(statusLine({ kind: "missing", next: null }, null, m, now, "sv")).toBe("Inte gjord än.");
  });

  it("avvikelserna räknas per utrustning: det senaste året, och de som är öppna", () => {
    expect(countLinked([{ day: "2026-12-01", open: true }, { day: "2025-12-14", open: false }], today)).toEqual({ year: 1, open: 1 });
  });
});

describe("ändringsloggen", () => {
  const entry = (tableName: string, operation: AuditEntry["operation"], oldData: unknown, newData: unknown) => ({ tableName, operation, oldData, newData }) as AuditEntry;

  it("säger vad som hände med en utrustning, det som görs regelbundet och ett tillfälle", () => {
    const title = (e: AuditEntry) => hooks.audit!(e, "sv")?.title;
    expect(title(entry("Equipment", "INSERT", null, { name: "Skjutmått", tag: "M-001" }))).toBe("Lade till utrustningen Skjutmått (M-001)");
    expect(title(entry("Equipment", "UPDATE", { name: "Bandsåg", tag: "", active: true }, { name: "Bandsåg", tag: "", active: false }))).toBe("Markerade att Bandsåg inte används längre");
    expect(title(entry("EquipmentCheck", "INSERT", null, { name: "Kalibrering", equipmentName: "Skjutmått (M-001)" }))).toBe("Lade till Kalibrering för Skjutmått (M-001)");
    expect(title(entry("EquipmentCheck", "UPDATE", { name: "Service", equipmentName: "Truck", active: true }, { name: "Service", equipmentName: "Truck", active: false }))).toBe("Markerade att Service inte gäller längre för Truck");
    expect(title(entry("EquipmentRecord", "INSERT", null, { checkName: "Kalibrering", equipmentName: "Skjutmått (M-001)", result: "ok" }))).toBe("Registrerade Kalibrering för Skjutmått (M-001): godkänd");
    expect(title(entry("EquipmentRecord", "INSERT", null, { checkName: "Kalibrering", equipmentName: "Skjutmått (M-001)", result: "failed" }))).toBe("Registrerade Kalibrering för Skjutmått (M-001): underkänd");
    expect(title(entry("EquipmentRecord", "DELETE", { checkName: "Service", equipmentName: "Truck", result: "ok" }, null))).toBe("Tog bort ett tillfälle: Service för Truck");
    expect(hooks.audit!(entry("Supplier", "INSERT", null, {}), "sv")).toBeNull();
  });

  it("visar datum utan klockslag och gömmer id:n", () => {
    const record = hooks.audit!(entry("EquipmentRecord", "INSERT", null, {}), "sv")!;
    expect(record.show!("nextAt", "2027-06-01T00:00:00.000Z")).toBe("2027-06-01");
    expect(record.hidden).toEqual(["checkId", "equipmentName", "checkName", "doneById", "result"]);
    expect(hooks.audit!(entry("Equipment", "UPDATE", {}, {}), "sv")!.hidden).toEqual(["ownerId", "placeId"]);
  });
});
