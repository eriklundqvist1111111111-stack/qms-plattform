import { describe, expect, it } from "vitest";
import type { AuditEntry } from "@/core/audit-text";
import { placeholders } from "@/core/i18n";
import { MODULES } from "@/modules/registry";
import { contentProblems, requirements, type ComplianceContent } from "../content";
import { DEFAULT_CONTENT } from "../defaults";
import { hooks } from "../hooks";
import { messages } from "../messages";
import { activeLists, autoStatus, firstError, judgeSchema, requirementStatus, statusLabel, statusTone, summarize } from "../rules";

const m = messages.sv;
const c = DEFAULT_CONTENT;
const today = "2026-12-15";
const known = new Set(MODULES.flatMap((x) => x.evidence ?? []));

describe("modulens kravlistor", () => {
  it("är i ordning, och varje krav pekar bara på underlag som en modul har", () => {
    expect(contentProblems(c, known)).toEqual([]);
    // Arbetsmiljölistan är med från början. ISO 9001 väljer företaget.
    expect(c.lists.map((l) => [l.key, l.optional ?? false])).toEqual([["sam", false], ["iso9001", true]]);
  });

  it("arbetsmiljölistan följer AFS 2023:1, 6–15 §§", () => {
    const sam = c.lists[0]!;
    expect(requirements(sam).map((r) => [r.key, r.ref])).toEqual([
      ["sam.medverkan", "6 §"], ["sam.policy", "7 §"], ["sam.rutiner", "8 §"], ["sam.uppgifter", "9 §"], ["sam.kunskaper", "10 §"], ["sam.instruktioner", "10 §"],
      ["sam.undersokning", "11 §"], ["sam.riskbedomning", "11 §"], ["sam.utredning", "12 §"], ["sam.atgarder", "13 §"],
      ["sam.uppfoljning", "14 §"], ["sam.foretagshalsovard", "15 §"],
    ]);
    // Företagshälsovården kan appen inte se: det kravet bedömer företaget alltid själv.
    expect(requirements(sam).filter((r) => !r.evidence?.length).map((r) => r.key)).toEqual(["sam.foretagshalsovard"]);
  });

  it("ISO-listan följer avsnitten i 2026 års utgåva, och pekar bara på underlag som verkligen hör till kravet", () => {
    const iso = c.lists[1]!;
    expect(iso.name.sv).toBe("ISO 9001:2026");
    expect(iso.groups.map((g) => g.title.sv)).toEqual(["4 Organisationens förutsättningar", "5 Ledarskap", "6 Planering", "7 Stöd", "8 Verksamhet", "9 Utvärdering av prestanda", "10 Förbättringar"]);
    expect(requirements(iso).map((r) => r.ref)).toEqual(["4.1", "4.2", "4.3", "4.4", "5.1", "5.2", "5.3", "6.1", "6.2", "6.3", "7.1", "7.1.5", "7.1.6", "7.2", "7.3", "7.4", "7.5", "8.1", "8.2", "8.2.1", "8.3", "8.4", "8.5", "8.6", "8.7", "9.1", "9.1.2", "9.2", "9.3", "10.1", "10.2"]);
    // Avsnitt 10.3 finns inte i 2026 års utgåva: ständig förbättring är 10.1.
    expect(requirements(iso).some((r) => r.ref === "10.3")).toBe(false);
    expect(Object.fromEntries(requirements(iso).filter((r) => r.evidence?.length).map((r) => [r.ref, r.evidence]))).toEqual({
      "6.3": ["changes.handled"], "7.1.5": ["equipment.checked"], "7.2": ["competence.records"], "7.5": ["documents.register"], "8.2.1": ["reports.complaints"], "8.4": ["suppliers.reviewed", "deliveries.checked"],
      "8.7": ["reports.handling"], "9.3": ["compliance.review"], "10.1": ["compliance.plan"], "10.2": ["reports.handling", "compliance.plan"],
    });
    // Riskbedömningen under Risker gäller arbetsmiljön, och är inte underlag för standardens risker och möjligheter.
    expect(requirements(iso).find((r) => r.ref === "6.1")!.evidence).toBeUndefined();
  });

  it("varje moduls underlag börjar med modulens nyckel, och det som listorna pekar på finns", () => {
    for (const mod of MODULES) for (const e of mod.evidence ?? []) expect(e.startsWith(`${mod.key}.`), e).toBe(true);
    expect([...known].sort()).toEqual(["abuse.handling", "abuse.plan", "allergens.list", "changes.handled", "checks.done", "competence.intro", "competence.records", "compliance.plan", "compliance.review", "crisis.plan", "deliveries.checked", "documents.register", "equipment.checked", "excursions.routine", "fire.practice", "fire.responsibility", "fire.rules", "logs.kept", "reports.complaints", "reports.handling", "risks.assessment", "suppliers.reviewed", "workenv.policy", "workenv.rep", "workenv.review", "workenv.tasks", "year.activities"]);
  });

  it("hittar dubbla nycklar, saknad text och underlag som inte finns", () => {
    const sam = c.lists[0]!;
    const bad: ComplianceContent = {
      lists: [
        sam,
        { ...sam, groups: [{ title: { sv: "Rubrik", en: "" }, items: [{ key: "annan.krav", ref: "", text: { sv: "Text", en: "" }, evidence: ["finns.inte"] }] }] },
        { key: "tom", name: { sv: "Tom", en: "Empty" }, short: { sv: "x", en: "x" }, source: { sv: "x", en: "x" }, groups: [] },
      ],
    };
    const problems = contentProblems(bad, known).join("\n");
    for (const part of ["finns två gånger (sam)", "rubrik i listan sam saknar", "(annan.krav)", "kravet annan.krav saknar", "underlag som ingen modul har (finns.inte)", "listan tom har inga krav"]) expect(problems).toContain(part);
  });

  it("texterna har samma platshållare på båda språken", () => {
    for (const key of Object.keys(messages.sv) as (keyof typeof messages.sv)[]) expect(placeholders(messages.en[key]), key).toEqual(placeholders(messages.sv[key]));
  });
});

describe("läget för ett krav", () => {
  it("underlaget från modulerna ger det sämsta läget, och inget läge utan underlag", () => {
    expect(autoStatus([])).toBeNull();
    expect(autoStatus([{ status: "ok" }, { status: "ok" }])).toBe("ok");
    expect(autoStatus([{ status: "ok" }, { status: "review" }])).toBe("review");
    expect(autoStatus([{ status: "review" }, { status: "missing" }, { status: "ok" }])).toBe("missing");
  });

  it("den egna bedömningen gäller före appens, och ska ses över efter ett år", () => {
    expect(requirementStatus(null, null, today)).toEqual({ status: "none", by: "none", stale: false });
    expect(requirementStatus("missing", null, today)).toEqual({ status: "missing", by: "auto", stale: false });
    // Policyn finns i en pärm, inte i appen: företagets egen bedömning gäller.
    expect(requirementStatus("missing", { status: "ok", judgedAt: "2026-06-01" }, today)).toEqual({ status: "ok", by: "own", stale: false });
    expect(requirementStatus("ok", { status: "missing", judgedAt: "2026-12-01" }, today).status).toBe("missing");
    // Precis ett år gammal gäller den fortfarande. Dagen efter ska den ses över.
    expect(requirementStatus(null, { status: "ok", judgedAt: "2025-12-15" }, today)).toMatchObject({ status: "ok", stale: false });
    expect(requirementStatus(null, { status: "ok", judgedAt: "2025-12-14" }, today)).toEqual({ status: "review", by: "own", stale: true });
    // Det som inte gäller oss behöver inte ses över varje år.
    expect(requirementStatus("missing", { status: "na", judgedAt: "2020-01-01" }, today)).toEqual({ status: "na", by: "own", stale: false });
    // En okänd bedömning räknas inte.
    expect(requirementStatus("ok", { status: "kanske", judgedAt: today }, today).by).toBe("auto");
  });

  it("utan val används listorna som är med från början, annars de valda", () => {
    const lists = [{ key: "sam" }, { key: "iso9001", optional: true }, { key: "kommun", optional: true }];
    expect(activeLists(lists, null).map((l) => l.key)).toEqual(["sam"]);
    expect(activeLists(lists, ["iso9001", "sam", "finns-inte"]).map((l) => l.key)).toEqual(["sam", "iso9001"]);
    // Företaget kan välja bort även en lista som är med från början.
    expect(activeLists(lists, ["iso9001"]).map((l) => l.key)).toEqual(["iso9001"]);
    expect(activeLists(lists, [])).toEqual([]);
  });

  it("summan räknar inte krav som inte gäller", () => {
    expect(summarize(["ok", "ok", "review", "missing", "none", "na"])).toEqual({ ok: 2, review: 1, missing: 1, none: 1, na: 1, total: 5 });
    expect(summarize([])).toMatchObject({ ok: 0, total: 0 });
  });

  it("läget visas med ord och med en färg som betyder samma sak", () => {
    expect((["ok", "review", "missing", "na", "none"] as const).map((s) => [statusLabel(s, m), statusTone(s)])).toEqual([["I ordning", "ok"], ["Se över", "warn"], ["Brist", "danger"], ["Gäller inte", "neutral"], ["Inte bedömt", "neutral"]]);
  });

  it("allt utom I ordning behöver en mening om varför", () => {
    const error = (fields: Record<string, unknown>) => {
      const r = judgeSchema.safeParse(fields);
      return r.success ? "" : firstError(r.error, m);
    };
    expect(error({ status: "ok" })).toBe("");
    expect(error({})).toBe(m.errStatus);
    expect(error({ status: "none" })).toBe(m.errStatus);
    for (const status of ["review", "missing", "na"]) expect(error({ status, note: "  " }), status).toBe(m.errNote);
    expect(error({ status: "na", note: "Vi har inga arbeten med allvarliga risker." })).toBe("");
  });
});

describe("ändringsloggen", () => {
  const entry = (operation: AuditEntry["operation"], oldData: unknown, newData: unknown) => ({ tableName: "RequirementJudgement", operation, oldData, newData }) as AuditEntry;

  it("säger vilket krav som bedömdes och hur, med listans namn och var kravet står", () => {
    expect(hooks.audit!(entry("INSERT", null, { listKey: "sam", reqKey: "sam.policy", status: "ok" }), "sv")!.title).toBe("Bedömde kravet 7 § i Systematiskt arbetsmiljöarbete: i ordning");
    expect(hooks.audit!(entry("UPDATE", { status: "ok" }, { listKey: "sam", reqKey: "sam.policy", status: "missing" }), "sv")!.title).toBe("Bedömde kravet 7 § i Systematiskt arbetsmiljöarbete: brist");
    expect(hooks.audit!(entry("DELETE", { listKey: "sam", reqKey: "sam.policy", status: "ok" }, null), "sv")!.title).toBe("Tog bort den egna bedömningen av kravet 7 § i Systematiskt arbetsmiljöarbete");
    // Ett krav som inte finns längre visas med sin nyckel.
    expect(hooks.audit!(entry("INSERT", null, { listKey: "gammal", reqKey: "gammal.krav", status: "ok" }), "sv")!.title).toBe("Bedömde kravet gammal.krav i gammal: i ordning");
    const text = hooks.audit!(entry("INSERT", null, {}), "sv")!;
    expect(text.show!("status", "review")).toBe("Se över");
    expect(text.hidden).toEqual(["listKey", "reqKey", "judgedById", "judgedAt"]);
    expect(hooks.audit!({ ...entry("INSERT", null, {}), tableName: "Supplier" } as AuditEntry, "sv")).toBeNull();
  });
});
