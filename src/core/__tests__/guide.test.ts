import { describe, expect, it } from "vitest";
import { activeAreas, areaAfter, areaStatus, dueDateFor, findQuestion, guideProblems, guideState, questionState, type Answer, type GuideArea, type GuideData } from "../guide";

const t = (sv: string) => ({ sv, en: `${sv} (en)` });
const q = (key: string, extra: Partial<GuideArea["questions"][number]> = {}) => ({ key, text: t(`Fråga ${key}`), action: t(`Gör ${key}`), why: t("Därför"), priority: 2 as const, ...extra });

const AREAS: GuideArea[] = [
  { slug: "ansvar", name: t("Ansvar"), intro: t("Vem gör vad?"), questions: [q("ansvar.a"), q("ansvar.b")] },
  {
    slug: "dokument", name: t("Dokument"), intro: t("Ordning på rutinerna"),
    questions: [q("dokument.register", { auto: { fact: "documents.any", text: t("Appen ser dokument") }, link: { href: "/documents", label: t("Öppna"), needs: "documents" } }), q("dokument.agare")],
  },
  { slug: "appen", name: t("Appen"), intro: t("Kom igång"), questions: [q("appen.aret", { needs: "year" })] },
];

const data = (answers: Record<string, Answer> = {}, facts: string[] = [], done: string[] = []): GuideData => ({ answers: new Map(Object.entries(answers)), facts: new Set(facts), doneKeys: new Set(done) });

describe("vilka frågor som ställs", () => {
  it("frågor om en avstängd modul ställs inte, och ett tomt område försvinner", () => {
    expect(activeAreas(AREAS, []).map((a) => a.slug)).toEqual(["ansvar", "dokument"]);
    expect(activeAreas(AREAS, ["year"]).map((a) => a.slug)).toEqual(["ansvar", "dokument", "appen"]);
  });

  it("en länk till en avstängd modul visas inte, men frågan ställs", () => {
    expect(findQuestion(activeAreas(AREAS, []), "dokument.register")?.link).toBeUndefined();
    expect(findQuestion(activeAreas(AREAS, ["documents"]), "dokument.register")?.link?.href).toBe("/documents");
  });

  it("nästa område, och inget efter det sista", () => {
    expect(areaAfter(AREAS, "ansvar")?.slug).toBe("dokument");
    expect(areaAfter(AREAS, "appen")).toBeNull();
    expect(areaAfter(AREAS, "finns-inte")).toBeNull();
  });
});

describe("svaren", () => {
  const register = findQuestion(AREAS, "dokument.register")!;

  it("det appen ser går före det sparade svaret", () => {
    expect(questionState(register, data({ "dokument.register": "NO" }, ["documents.any"]))).toEqual({ answer: "YES", auto: true, inPlace: true });
    expect(questionState(register, data({ "dokument.register": "NO" }))).toEqual({ answer: "NO", auto: false, inPlace: false });
    expect(questionState(register, data())).toEqual({ answer: null, auto: false, inPlace: false });
  });

  it("ett Nej är på plats när åtgärden är klar", () => {
    expect(questionState(register, data({ "dokument.register": "NO" }, [], ["dokument.register"])).inPlace).toBe(true);
    // En klar åtgärd utan svar räknas inte.
    expect(questionState(register, data({}, [], ["dokument.register"])).inPlace).toBe(false);
  });

  it("läget i ett område: inte påbörjat, påbörjat, jobba med, lite kvar och på plats", () => {
    const area = AREAS[0]!;
    expect(areaStatus(area, data()).tone).toBe("todo");
    expect(areaStatus(area, data({ "ansvar.a": "YES" })).tone).toBe("started");
    expect(areaStatus(area, data({ "ansvar.a": "NO", "ansvar.b": "UNSURE" })).tone).toBe("work");
    expect(areaStatus(area, data({ "ansvar.a": "YES", "ansvar.b": "UNSURE" }))).toEqual({ slug: "ansvar", inPlace: 1, total: 2, answered: 2, tone: "some" });
    expect(areaStatus(area, data({ "ansvar.a": "YES", "ansvar.b": "YES" })).tone).toBe("ok");
  });

  it("hela guiden: antal, och första området med något kvar", () => {
    const areas = activeAreas(AREAS, ["year"]);
    expect(guideState(areas, data())).toMatchObject({ answered: 0, total: 5, inPlace: 0, next: "ansvar" });
    expect(guideState(areas, data({ "ansvar.a": "YES", "ansvar.b": "NO" }, ["documents.any"]))).toMatchObject({ answered: 3, inPlace: 2, next: "dokument" });
    expect(guideState(areas, data({ "ansvar.a": "YES", "ansvar.b": "NO", "dokument.agare": "YES", "appen.aret": "UNSURE" }, ["documents.any"])).next).toBeNull();
  });

  it("viktiga frågor ska vara klara först", () => {
    const now = new Date("2026-12-15T08:00:00");
    expect(dueDateFor(1, now).toISOString().slice(0, 10)).toBe("2027-01-14");
    expect(dueDateFor(3, now).toISOString().slice(0, 10)).toBe("2027-03-15");
  });
});

describe("frågornas form", () => {
  const modules = new Set(["documents", "year"]);
  const facts = new Set(["documents.any"]);

  it("frågorna ovan är i ordning", () => {
    expect(guideProblems(AREAS, modules, facts)).toEqual([]);
  });

  it("hittar dubbla nycklar, saknad text, okänd modul och okänd uppgift", () => {
    const bad: GuideArea[] = [
      { slug: "ett", name: t("Ett"), intro: t("Text"), questions: [q("ett.a"), q("ett.a"), q("utan punkt"), q("ett.b", { needs: "finns-inte" }), q("ett.c", { auto: { fact: "okänd", text: t("x") } }), q("ett.d", { text: { sv: "Bara svenska", en: "" } })] },
      { slug: "ett", name: t("Två"), intro: t("Text"), questions: [] },
    ];
    const problems = guideProblems(bad, modules, facts).join("\n");
    for (const part of ["ett.a: nyckeln finns två gånger", "utan punkt: nyckeln ska se ut", "finns-inte", "okänd", "ett.d: frågan", "ett: området finns två gånger", "ett: området har inga frågor"]) expect(problems).toContain(part);
  });
});
