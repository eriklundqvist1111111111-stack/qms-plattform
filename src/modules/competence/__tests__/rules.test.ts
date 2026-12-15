import { describe, expect, it } from "vitest";
import type { AuditEntry } from "@/core/audit-text";
import { placeholders } from "@/core/i18n";
import { contentProblems, type CompetenceContent } from "../content";
import { DEFAULT_CONTENT } from "../defaults";
import { hooks } from "../hooks";
import { messages } from "../messages";
import { cellsFor, countCells, expiryFor, firstError, introState, latestRecords, recordSchema, skillSchema, staffSchema, type RecordRow } from "../rules";

const m = messages.sv;
const c = DEFAULT_CONTENT;
const today = "2026-12-15";
let n = 0;
const rec = (staffId: string, skillId: string, takenAt: string, expiresAt: string | null): RecordRow => ({ id: `r${++n}`, staffId, skillId, takenAt, expiresAt, note: "", createdAt: new Date(2026, 0, 1, 0, 0, n) });

describe("modulens innehåll", () => {
  it("är i ordning: sex förslag och nio punkter i introduktionen, på båda språken", () => {
    expect(contentProblems(c)).toEqual([]);
    expect(c.skills.map((s) => s.key)).toEqual(["brandskydd", "hlr", "truck", "heta-arbeten", "fallskydd", "arbetsmiljo"]);
    expect(c.intro).toHaveLength(9);
    // Giltighetstiderna är kontrollerade mot källorna (docs/kompetens.md).
    expect(Object.fromEntries(c.skills.map((s) => [s.key, s.months]))).toMatchObject({ "heta-arbeten": 60, hlr: 12, brandskydd: 36, truck: null });
  });

  it("hittar dubbla nycklar, saknad text och orimliga tider", () => {
    const bad: CompetenceContent = { skills: [c.skills[0]!, c.skills[0]!, { key: "x", name: { sv: "Bara svenska", en: "" }, months: 0 }], intro: [{ key: "a b", text: { sv: "Text", en: "" } }] };
    const problems = contentProblems(bad).join("\n");
    for (const part of ["(brandskydd)", "(x)", "förslaget x saknar namn", "förslaget x ska gälla", "(a b)", "punkten a b saknar"]) expect(problems).toContain(part);
    expect(contentProblems({ skills: [], intro: [] })).toEqual(["competence: introduktionens punkter saknas."]);
  });

  it("texterna har samma platshållare på båda språken", () => {
    for (const key of Object.keys(messages.sv) as (keyof typeof messages.sv)[]) expect(placeholders(messages.en[key]), key).toEqual(placeholders(messages.sv[key]));
  });
});

describe("det som skickas in", () => {
  it("en person behöver ett namn; rollen och inloggningen är frivilliga", () => {
    expect(staffSchema.parse({ name: "  Omar Said " })).toEqual({ name: "Omar Said", title: "", userId: "" });
    const bad = staffSchema.safeParse({ name: "O" });
    expect(bad.success ? "" : firstError(bad.error, m)).toBe(m.errStaffName);
  });

  it("en kompetens gäller ett antal månader, eller tills vidare", () => {
    expect(skillSchema.parse({ name: "Truckförare", validMonths: "" })).toEqual({ name: "Truckförare", validMonths: null, forAll: false });
    expect(skillSchema.parse({ name: "Heta arbeten", validMonths: "60", forAll: "1" })).toEqual({ name: "Heta arbeten", validMonths: 60, forAll: true });
    expect(skillSchema.parse({ name: "HLR" })).toMatchObject({ validMonths: null });
    for (const validMonths of ["0", "121", "1.5", "tre"]) {
      const bad = skillSchema.safeParse({ name: "HLR", validMonths });
      expect(bad.success ? "" : firstError(bad.error, m), validMonths).toBe(m.errMonths);
    }
  });

  it("ett tillfälle kan inte ligga i framtiden, och slutdatumet ligger efter dagen", () => {
    const schema = recordSchema(today);
    const ok = schema.parse({ skillId: "s1", staffIds: ["a", "b", "a"], takenAt: "2026-12-01" });
    expect(ok).toEqual({ skillId: "s1", staffIds: ["a", "b"], takenAt: "2026-12-01", expiresAt: "", note: "" });
    const error = (fields: Record<string, unknown>) => {
      const r = schema.safeParse({ skillId: "s1", staffIds: ["a"], takenAt: "2026-12-01", ...fields });
      return r.success ? "" : firstError(r.error, m);
    };
    expect(error({ takenAt: "2026-12-16" })).toBe(m.errTakenAt);
    expect(error({ takenAt: "2026-02-30" })).toBe(m.errTakenAt);
    expect(error({ expiresAt: "2026-12-01" })).toBe(m.errExpiresAt);
    expect(error({ expiresAt: "snart" })).toBe(m.errExpiresAt);
    expect(error({ staffIds: [] })).toBe(m.errStaff);
    expect(error({ skillId: "" })).toBe(m.errSkill);
    expect(error({ expiresAt: "2027-06-01" })).toBe("");
  });
});

describe("läget", () => {
  it("slutdatumet är det valda, annars dagen plus giltighetstiden", () => {
    expect(expiryFor("2026-01-31", 1)).toBe("2026-02-28");
    expect(expiryFor("2022-03-10", 60)).toBe("2027-03-10");
    expect(expiryFor("2026-01-31", 12, "2026-06-01")).toBe("2026-06-01");
    expect(expiryFor("2026-01-31", null)).toBeNull();
  });

  it("det senaste tillfället gäller, även om ett äldre har ett senare slutdatum", () => {
    const old = rec("a", "hlr", "2025-01-10", "2027-01-10");
    const newer = rec("a", "hlr", "2026-01-10", "2026-06-10");
    const sameDay = rec("a", "hlr", "2026-01-10", "2027-01-10");
    expect(latestRecords([old, newer]).get("a:hlr")).toBe(newer);
    // Samma dag: den som lades in sist gäller (en rättelse).
    expect(latestRecords([sameDay, old, newer]).get("a:hlr")).toBe(sameDay);
  });

  it("en person visas med det hen har, och med det alla ska ha men hen saknar", () => {
    const skills = [
      { id: "brand", name: "Brandskydd", forAll: true, active: true },
      { id: "hlr", name: "HLR", forAll: false, active: true },
      { id: "truck", name: "Truck", forAll: false, active: true },
      { id: "heta", name: "Heta arbeten", forAll: false, active: true },
      { id: "gammal", name: "Gammal kurs", forAll: true, active: false },
    ];
    const latest = latestRecords([rec("a", "hlr", "2025-12-20", "2026-12-20"), rec("a", "truck", "2020-01-01", null), rec("a", "heta", "2021-12-14", "2026-12-14"), rec("a", "gammal", "2020-01-01", "2021-01-01"), rec("b", "brand", "2026-01-01", "2029-01-01")]);
    const cells = cellsFor("a", skills, latest, today, 30);
    expect(cells.map((x) => [x.skillId, x.status === "missing" ? "missing" : x.status.kind])).toEqual([["brand", "missing"], ["hlr", "soon"], ["truck", "open"], ["heta", "expired"]]);
    expect(countCells(cells)).toEqual({ expired: 1, soon: 1, missing: 1 });
    expect(cellsFor("b", skills, latest, today, 30).map((x) => x.skillId)).toEqual(["brand"]);
  });

  it("introduktionen är klar när alla punkter som finns är gjorda", () => {
    const points = c.intro.slice(0, 3);
    const keys = points.map((p) => p.key);
    expect(introState(points, [])).toEqual({ done: 0, total: 3, complete: false });
    expect(introState(points, [keys[0]!, "finns-inte-langre"])).toEqual({ done: 1, total: 3, complete: false });
    expect(introState(points, keys)).toEqual({ done: 3, total: 3, complete: true });
    expect(introState([], [])).toMatchObject({ complete: false });
  });
});

describe("ändringsloggen", () => {
  const entry = (tableName: string, operation: AuditEntry["operation"], oldData: unknown, newData: unknown) => ({ tableName, operation, oldData, newData }) as AuditEntry;

  it("säger vad som hände med en person, en kompetens och ett tillfälle", () => {
    const title = (e: AuditEntry) => hooks.audit!(e, "sv")?.title;
    expect(title(entry("Staff", "INSERT", null, { name: "Omar Said" }))).toBe("Lade till Omar Said i kompetensregistret");
    expect(title(entry("Staff", "UPDATE", { name: "Omar Said", active: true }, { name: "Omar Said", active: false }))).toBe("Markerade att Omar Said har slutat");
    expect(title(entry("Staff", "UPDATE", { name: "Omar Said", active: true, introDone: [] }, { name: "Omar Said", active: true, introDone: ["lokaler"] }))).toBe("Bockade av introduktionen för Omar Said");
    expect(title(entry("Skill", "UPDATE", { name: "HLR", active: true }, { name: "HLR", active: false }))).toBe("Stängde av kompetensen HLR");
    expect(title(entry("StaffSkill", "INSERT", null, { staffName: "Omar Said", skillName: "Truckförare" }))).toBe("Registrerade Truckförare för Omar Said");
    expect(title(entry("StaffSkill", "DELETE", { staffName: "Omar Said", skillName: "Truckförare" }, null))).toBe("Tog bort Truckförare för Omar Said");
    expect(hooks.audit!(entry("Report", "INSERT", null, {}), "sv")).toBeNull();
  });

  it("visar introduktionens punkter som text och datum utan klockslag, och gömmer id:n", () => {
    const staff = hooks.audit!(entry("Staff", "UPDATE", { introDone: [] }, { introDone: [c.intro[0]!.key] }), "sv")!;
    expect(staff.show!("introDone", [c.intro[0]!.key])).toBe(c.intro[0]!.text.sv);
    expect(staff.hidden).toContain("userId");
    const record = hooks.audit!(entry("StaffSkill", "INSERT", null, {}), "sv")!;
    expect(record.show!("expiresAt", "2027-03-10T00:00:00.000Z")).toBe("2027-03-10");
    expect(record.hidden).toEqual(["staffId", "skillId", "staffName", "skillName"]);
  });
});
