import { describe, expect, it } from "vitest";
import type { AuditEntry } from "@/core/audit-text";
import { placeholders } from "@/core/i18n";
import { contentProblems, type FireContent } from "../content";
import { DEFAULT_CONTENT } from "../defaults";
import { hooks } from "../hooks";
import { messages } from "../messages";
import { drillSchema, dueStatus, duration, filled, firstError, sectionSchemas, trainingDue, type Info } from "../rules";

const m = messages.sv;
const c = DEFAULT_CONTENT;
const info = (extra: Partial<Info> = {}): Info => ({ owner: "", ownerNote: "", landlord: "", leadName: "", equipment: "", assembly: "", rules: "", trainingAt: null, ...extra });

describe("modulens innehåll", () => {
  it("är i ordning: ett förslag på regler och sex punkter vid en övning, på båda språken", () => {
    expect(contentProblems(c)).toEqual([]);
    expect(c.drill.map((d) => d.key)).toEqual(["larm", "lokaler", "dorrar", "vagar", "besokare", "rakna"]);
    expect(c.rules.sv.split("\n")).toHaveLength(6);
    expect(c.rules.en.split("\n")).toHaveLength(6);
  });

  it("hittar saknad text och dubbla nycklar", () => {
    const bad: FireContent = { rules: { sv: "Regler", en: "" }, drill: [c.drill[0]!, c.drill[0]!, { key: "x y", label: { sv: "Bara svenska", en: "" } }] };
    const problems = contentProblems(bad).join("\n");
    for (const part of ["förslaget på regler saknas", "(larm)", "(x y)", "punkten x y saknar"]) expect(problems).toContain(part);
    expect(contentProblems({ rules: c.rules, drill: [] })).toEqual(["fire: övningens punkter saknas."]);
  });

  it("texterna har samma platshållare på båda språken", () => {
    for (const key of Object.keys(messages.sv) as (keyof typeof messages.sv)[]) expect(placeholders(messages.en[key]), key).toEqual(placeholders(messages.sv[key]));
  });
});

describe("så har vi det", () => {
  it("en del är ifylld när det som krävs finns", () => {
    expect(filled(null)).toEqual({ responsibility: false, equipment: false, assembly: false, rules: false, training: false });
    expect(filled(info({ owner: "own" })).responsibility).toBe(true);
    // Delat ansvar räknas först när det står vem som sköter vad.
    expect(filled(info({ owner: "shared" })).responsibility).toBe(false);
    expect(filled(info({ owner: "shared", ownerNote: "Hyresvärden sköter larmet." })).responsibility).toBe(true);
    expect(filled(info({ owner: "någon" })).responsibility).toBe(false);
    expect(filled(info({ equipment: "Släckare vid entrén.", assembly: "Parkeringen", rules: "Inga ljus.", trainingAt: new Date() }))).toEqual({ responsibility: false, equipment: true, assembly: true, rules: true, training: true });
  });

  it("det som skickas in per del", () => {
    const error = (section: keyof typeof sectionSchemas, fields: Record<string, string>) => {
      const r = sectionSchemas[section].safeParse(fields);
      return r.success ? null : firstError(r.error, m);
    };
    expect(error("responsibility", {})).toBe(m.errOwner);
    expect(error("responsibility", { owner: "shared" })).toBe(m.errOwnerNote);
    expect(error("responsibility", { owner: "landlord" })).toBeNull();
    expect(error("equipment", { equipment: " " })).toBe(m.errEquipment);
    expect(error("assembly", { assembly: "" })).toBe(m.errAssembly);
    expect(error("rules", { rules: "x" })).toBe(m.errRules);
    expect(error("training", { trainingAt: "i våras" })).toBe(m.errTrainingAt);
    expect(sectionSchemas.training.parse({ trainingAt: "2025-10-01" })).toEqual({ trainingAt: "2025-10-01", trainingNote: "" });
  });

  it("utbildningen görs om efter tre år", () => {
    expect(trainingDue("2025-10-01")).toBe("2028-10-01");
    expect(dueStatus(trainingDue("2023-11-01"), "2026-12-15", 30)).toMatchObject({ kind: "late", nextAt: "2026-11-01" });
    expect(dueStatus(trainingDue("2024-01-05"), "2026-12-15", 30).kind).toBe("soon");
    expect(dueStatus(trainingDue("2025-10-01"), "2026-12-15", 30).kind).toBe("planned");
  });
});

describe("en utrymningsövning", () => {
  const keys = c.drill.map((d) => d.key);
  const today = "2026-12-15";
  const base = { heldAt: "2026-12-10", people: "12" };
  const parse = (fields: Record<string, unknown>) => drillSchema(keys, today).safeParse({ checks: [], ...fields });
  const error = (fields: Record<string, unknown>) => {
    const r = parse(fields);
    return r.success ? null : firstError(r.error, m);
  };

  it("kräver när och hur många; nästa övning blir ett år senare om inget väljs", () => {
    expect(parse(base).data).toEqual({ heldAt: "2026-12-10", people: 12, seconds: null, scenario: "", checks: [], wentWell: "", improve: "", actionTitle: "", nextAt: "2027-12-10" });
    expect(error({ ...base, heldAt: "" })).toBe(m.errHeldAt);
    expect(error({ ...base, heldAt: "2026-12-16" })).toBe(m.errHeldAtFuture);
    expect(error({ ...base, people: "" })).toBe(m.errPeople);
    expect(error({ ...base, people: "0" })).toBe(m.errPeople);
    expect(error({ ...base, nextAt: "2026-12-10" })).toBe(m.errNextAt);
    expect(parse({ ...base, nextAt: "2027-06-01" }).data?.nextAt).toBe("2027-06-01");
  });

  it("tiden räknas om till sekunder, och bara punkter som finns sparas", () => {
    expect(parse({ ...base, minutes: "2", seconds: "45" }).data?.seconds).toBe(165);
    expect(parse({ ...base, minutes: "", seconds: "50" }).data?.seconds).toBe(50);
    expect(parse({ ...base, minutes: "3" }).data?.seconds).toBe(180);
    expect(parse({ ...base, minutes: "", seconds: "" }).data?.seconds).toBeNull();
    expect(parse({ ...base, checks: ["larm", "larm", "påhittad", "rakna"] }).data?.checks).toEqual(["larm", "rakna"]);
  });

  it("tiden skrivs i minuter och sekunder", () => {
    expect([165, 120, 45, 0].map((s) => duration(s, m))).toEqual(["2 min 45 s", "2 min", "45 s", "0 s"]);
  });
});

describe("ändringsloggens meningar", () => {
  const entry = (tableName: string, operation: string, oldData: unknown, newData: unknown): AuditEntry => ({ tableName, operation, oldData, newData, context: null });

  it("brandskyddet och en övning står med ord i stället för nycklar", () => {
    const set = hooks.audit!(entry("FireInfo", "INSERT", null, { owner: "shared" }), "sv")!;
    expect(set.title).toBe("Började fylla i brandskyddet");
    expect(set.show!("owner", "shared")).toBe("Vi delar på det med hyresvärden");
    expect(set.show!("trainingAt", "2025-10-01T00:00:00")).toBe("2025-10-01");
    expect(hooks.audit!(entry("FireInfo", "UPDATE", {}, {}), "sv")!.title).toBe("Ändrade brandskyddet");
    const drill = hooks.audit!(entry("FireDrill", "INSERT", null, { people: 12 }), "sv")!;
    expect(drill.title).toBe("Registrerade en utrymningsövning");
    expect(drill.show!("seconds", 165)).toBe("2 min 45 s");
    expect(drill.show!("checks", ["larm", "rakna"])).toBe("Larmet eller varningen nådde alla, Alla räknades in vid återsamlingsplatsen");
    expect(drill.show!("nextAt", "2027-12-10T00:00:00")).toBe("2027-12-10");
    expect(hooks.audit!(entry("Risk", "INSERT", null, {}), "sv")).toBeNull();
  });
});
