import { describe, expect, it } from "vitest";
import type { AuditEntry } from "@/core/audit-text";
import { general } from "@/packs/general/pack";
import { contentProblems, type RiskArea } from "../content";
import { hooks } from "../hooks";
import { messages } from "../messages";
import { areaStatus, countLevels, firstError, levelOf, levelOfScore, nextReview, reviewStatus, riskSchema, riskScore, unanswered, type Assessed } from "../rules";

const m = messages.sv;
const t = (sv: string) => ({ sv, en: `${sv} (en)` });
const AREA: RiskArea = { slug: "lokaler", name: t("Lokaler"), intro: t("Ljus och luft"), questions: [{ key: "lokaler.a", text: t("A?"), action: t("Gör A") }, { key: "lokaler.b", text: t("B?"), action: t("Gör B") }, { key: "lokaler.c", text: t("C?"), action: t("Gör C") }] };
const row = (answer: Assessed["answer"], probability: number | null = null, consequence: number | null = null): Assessed => ({ answer, probability, consequence });

describe("nivån", () => {
  it("är sannolikhet gånger konsekvens: 1–2 låg, 3–4 medel, 6–9 hög", () => {
    expect([[1, 1], [1, 2], [2, 1], [1, 3], [3, 1], [2, 2], [2, 3], [3, 2], [3, 3]].map(([p, c]) => levelOfScore(riskScore(p, c)))).toEqual(["LOW", "LOW", "LOW", "MEDIUM", "MEDIUM", "MEDIUM", "HIGH", "HIGH", "HIGH"]);
    expect(riskScore(2, null)).toBeNull();
    expect(riskScore(0, 2)).toBeNull();
    expect(riskScore(4, 1)).toBeNull();
    expect(levelOfScore(null)).toBeNull();
  });

  it("bara ett Nej är en risk", () => {
    expect(levelOf(row("NO", 3, 2))).toBe("HIGH");
    expect(levelOf(row("YES", 3, 2))).toBeNull();
    expect(levelOf(row("NA"))).toBeNull();
    expect(countLevels([row("NO", 3, 3), row("NO", 2, 2), row("NO", 1, 1), row("NO", 1, 2), row("YES"), row("NA")])).toEqual({ HIGH: 1, MEDIUM: 1, LOW: 2 });
  });
});

describe("det som skickas in", () => {
  const parse = (fields: Record<string, string>, hasOpen = false) => riskSchema(hasOpen).safeParse(fields);
  const error = (fields: Record<string, string>, hasOpen = false) => {
    const r = parse(fields, hasOpen);
    return r.success ? null : firstError(r.error, m);
  };
  const action = { actionTitle: "Bygg in kapen", responsibleId: "u1", dueDate: "2027-02-01" };

  it("Ja och Gäller inte oss behöver inget mer, och sparar ingen nivå", () => {
    expect(parse({ answer: "YES", probability: "3", consequence: "3", note: "gammalt" }).data).toEqual({ answer: "YES", probability: null, consequence: null, note: "", level: null, action: null });
    expect(parse({ answer: "NA" }).data?.answer).toBe("NA");
    expect(error({ answer: "KANSKE" })).toBe(m.errAnswer);
  });

  it("Nej kräver både sannolikhet och konsekvens", () => {
    expect(error({ answer: "NO" })).toBe(m.errLevel);
    expect(error({ answer: "NO", probability: "2" })).toBe(m.errLevel);
    expect(error({ answer: "NO", probability: "2", consequence: "4" })).not.toBeNull();
    expect(parse({ answer: "NO", probability: "1", consequence: "2", note: " Halt golv " }).data).toEqual({ answer: "NO", probability: 1, consequence: 2, note: "Halt golv", level: "LOW", action: null });
  });

  it("en hög risk kräver en åtgärd med vad, vem och när", () => {
    const high = { answer: "NO", probability: "3", consequence: "2" };
    expect(error(high)).toBe(m.errHighAction);
    expect(error({ ...high, actionTitle: "Bygg in kapen" })).toBe(m.errHighAction);
    expect(error({ ...high, ...action, dueDate: "" })).toBe(m.errHighAction);
    expect(error({ ...high, ...action, dueDate: "2027-13-01" })).toBe(m.errDue);
    expect(parse({ ...high, ...action }).data).toMatchObject({ level: "HIGH", action: { title: "Bygg in kapen", responsibleId: "u1", dueDate: "2027-02-01" } });
    // Finns redan en öppen åtgärd krävs ingen ny, och ingen läggs till.
    expect(parse(high, true).data).toMatchObject({ level: "HIGH", action: null });
    expect(parse({ ...high, ...action }, true).data?.action).toBeNull();
  });

  it("en lägre risk får en åtgärd bara när man väljer det, och då med vad, vem och när", () => {
    const low = { answer: "NO", probability: "1", consequence: "1" };
    expect(parse({ ...low, ...action }).data?.action).toBeNull();
    expect(error({ ...low, addAction: "1" })).toBe(m.errAction);
    expect(parse({ ...low, addAction: "1", ...action }).data).toMatchObject({ level: "LOW", action: { title: "Bygg in kapen" } });
  });
});

describe("läget", () => {
  it("per område: besvarade frågor och riskerna per nivå", () => {
    const byKey = new Map<string, Assessed>([["lokaler.a", row("YES")], ["lokaler.b", row("NO", 3, 3)]]);
    expect(areaStatus(AREA, byKey)).toEqual({ slug: "lokaler", answered: 2, total: 3, levels: { HIGH: 1, MEDIUM: 0, LOW: 0 } });
    expect(unanswered([AREA], byKey)).toBe(1);
    expect(unanswered([AREA], new Map())).toBe(3);
  });

  it("nästa genomgång är ett år efter den senaste", () => {
    expect(nextReview("2026-02-28")).toBe("2027-02-28");
    expect(nextReview("2024-02-29")).toBe("2025-02-28");
    expect(reviewStatus("2025-12-01", "2026-12-15", 30)).toMatchObject({ kind: "late", nextAt: "2026-12-01" });
    expect(reviewStatus("2026-01-10", "2026-12-15", 30)).toMatchObject({ kind: "soon", nextAt: "2027-01-10" });
    expect(reviewStatus("2026-10-15", "2026-12-15", 30).kind).toBe("planned");
  });
});

describe("paketets frågor", () => {
  it("Allmänt företag har 35 frågor i sex områden, och är i ordning", () => {
    const areas = general.content.risks!.areas;
    expect(contentProblems({ areas })).toEqual([]);
    expect(areas.map((a) => a.slug)).toEqual(["lokaler", "belastning", "maskiner", "kemikalier", "arbetet", "ensam"]);
    expect(areas.flatMap((a) => a.questions).length).toBe(35);
  });

  it("hittar dubbla nycklar, saknad text och ett område som krockar med modulens adresser", () => {
    const bad: RiskArea[] = [
      { ...AREA, questions: [...AREA.questions, AREA.questions[0]!, { key: "utan punkt", text: t("X?"), action: t("Gör X") }, { key: "lokaler.d", text: { sv: "Bara svenska", en: "" }, action: t("Gör D") }] },
      { slug: "print", name: t("Utskrift"), intro: t("x"), questions: [] },
    ];
    const problems = contentProblems({ areas: bad }).join("\n");
    for (const part of ["(lokaler.a)", "(utan punkt)", "lokaler.d saknar", "print", "har inga frågor"]) expect(problems).toContain(part);
  });
});

describe("ändringsloggens meningar", () => {
  const entry = (tableName: string, operation: string, oldData: unknown, newData: unknown): AuditEntry => ({ tableName, operation, oldData, newData, context: null });
  const text = (e: AuditEntry) => hooks.audit!(e, "sv")!;

  it("ett svar på en fråga står med frågans text", () => {
    const a = text(entry("Risk", "INSERT", null, { id: "r", questionKey: "lokaler.buller", title: null, answer: "NO", probability: 2, consequence: 3, note: "Kapen" }));
    expect(a.title).toBe('Svarade Nej på "Är ljudnivån så låg att ni kan prata med varandra utan att höja rösten?" i riskbedömningen');
    expect(a.hidden).toContain("answer");
    expect(a.show!("probability", 2)).toBe("2 (möjligt)");
    expect(a.show!("consequence", 3)).toBe("3 (mycket allvarligt)");
    expect(text(entry("Risk", "UPDATE", { questionKey: "lokaler.buller", answer: "NO" }, { questionKey: "lokaler.buller", answer: "YES" })).title).toBe('Ändrade bedömningen av "Är ljudnivån så låg att ni kan prata med varandra utan att höja rösten?"');
    expect(text(entry("Risk", "UPDATE", {}, { questionKey: "lokaler.buller", answer: "YES" })).show!("answer", "NA")).toBe("Gäller inte oss");
  });

  it("en egen risk och en genomgång", () => {
    expect(text(entry("Risk", "INSERT", null, { id: "r", questionKey: null, title: "Klämrisk vid kantpressen", answer: "NO" })).title).toBe('Lade till risken "Klämrisk vid kantpressen"');
    expect(text(entry("Risk", "DELETE", { id: "r", questionKey: null, title: "Klämrisk vid kantpressen" }, null)).title).toBe('Tog bort risken "Klämrisk vid kantpressen"');
    const review = text(entry("RiskReview", "INSERT", null, { id: "v", high: 1, medium: 2, low: 3, note: "Med skyddsombudet" }));
    expect(review.title).toBe("Markerade riskbedömningen som genomgången");
    expect(review.labels.high).toBe("Höga risker");
    expect(hooks.audit!(entry("Action", "INSERT", null, {}), "sv")).toBeNull();
  });
});
