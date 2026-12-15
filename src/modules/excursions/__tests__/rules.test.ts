import { describe, expect, it } from "vitest";
import { contentProblems } from "../content";
import { DEFAULT_CONTENT } from "../defaults";
import { messages } from "../messages";
import { countProblem, departItems, departSchema, firstError, isOverdue, ownLines, perAdult, PHONE_KEY, returnSchema, siteSchema, whenText } from "../rules";

const m = messages.sv;
const keys = DEFAULT_CONTENT.checks.map((c) => c.key);

describe("modulens innehåll", () => {
  it("har nio risker med förslag och åtta punkter före avfärd, på båda språken", () => {
    expect(contentProblems(DEFAULT_CONTENT)).toEqual([]);
    expect([DEFAULT_CONTENT.hazards.length, DEFAULT_CONTENT.checks.length]).toEqual([9, 8]);
  });

  it("stoppar nycklar som krockar med förskolans egna punkter, och tomma texter", () => {
    const bad = { hazards: [{ key: "egen-1", label: { sv: "Vatten", en: "Water" }, tip: { sv: "Gräns", en: "" } }], checks: [] };
    expect(contentProblems(bad)).toEqual([
      "excursions: kontrollen före avfärd ska ha mellan en och femton punkter.",
      "excursions: nyckeln går inte att använda eller finns två gånger (egen-1).",
      "excursions: egen-1 saknar text på ett språk.",
    ]);
  });
});

describe("kontrollen före avfärd", () => {
  it("har modulens punkter och sedan förskolans egna, utan tomma rader och dubbletter", () => {
    const own = ownLines("Västarna är med\n\n  Västarna är med  \nReflexerna är på\n" + Array.from({ length: 20 }, (_, i) => `Punkt ${i}`).join("\n"));
    expect(own.slice(0, 2)).toEqual(["Västarna är med", "Reflexerna är på"]);
    expect(own).toHaveLength(15);
    const items = departItems(DEFAULT_CONTENT, own.slice(0, 2), "sv");
    expect(items).toHaveLength(10);
    expect(items[0]).toEqual({ key: "forsta", label: "Första hjälpen-väskan är med" });
    expect(items.slice(-2)).toEqual([{ key: "egen-1", label: "Västarna är med" }, { key: "egen-2", label: "Reflexerna är på" }]);
    expect(departItems(DEFAULT_CONTENT, [], "en")[0]!.label).toBe("The first aid kit is with us");
  });

  it("kräver ett mål, antal barn och vuxna, och att allt är bockat", () => {
    const schema = departSchema([...keys, "egen-1"]);
    const ok = { siteName: "Storskogen", children: "12", adults: "3", checks: [...keys, "egen-1"] };
    expect(schema.parse(ok)).toMatchObject({ siteName: "Storskogen", children: 12, adults: 3 });
    expect(schema.parse({ ...ok, siteName: "", siteId: "abc" })).toMatchObject({ siteId: "abc", siteName: undefined });
    const error = (input: object) => firstError(schema.safeParse(input).error!, m);
    expect(error({ ...ok, siteName: "" })).toBe("Välj vart ni ska.");
    expect(error({ ...ok, children: "0" })).toBe("Skriv hur många barn som följer med.");
    expect(error({ ...ok, children: "tolv" })).toBe("Skriv hur många barn som följer med.");
    expect(error({ ...ok, adults: "" })).toBe("Skriv hur många vuxna som följer med.");
    // En punkt som saknas stoppar, också förskolans egen. Det går inte att skicka in egna nycklar i stället.
    expect(error({ ...ok, checks: keys })).toBe("Bocka av allt i listan innan ni går.");
    expect(error({ ...ok, checks: [...keys.slice(1), "egen-1", "hittepa"] })).toBe("Bocka av allt i listan innan ni går.");
  });
});

describe("räkningen vid hemkomst", () => {
  it("godtar rätt antal, och kräver en förklaring när det inte stämmer", () => {
    expect(countProblem(12, 12, "")).toBe(false);
    expect(countProblem(12, 11, "")).toBe(true);
    expect(countProblem(12, 11, "  a ")).toBe(true);
    expect(countProblem(12, 11, "Barn A blev hämtat vid parken.")).toBe(false);
    expect(countProblem(12, 13, "")).toBe(true);
    expect(returnSchema.parse({ returned: "11", note: " Hämtad " })).toEqual({ returned: 11, note: "Hämtad" });
    // Stämmer antalet finns ingen förklaring i formuläret.
    expect(returnSchema.parse({ returned: "12" })).toEqual({ returned: 12, note: "" });
    expect(firstError(returnSchema.safeParse({ returned: "", note: "" }).error ?? returnSchema.safeParse({ returned: "-1", note: "" }).error!, m)).toBe("Skriv hur många barn ni räknade.");
    expect(firstError(returnSchema.safeParse({ returned: "elva", note: "" }).error!, m)).toBe("Skriv hur många barn ni räknade.");
  });

  it("visar barn per vuxen, och när utflykten började", () => {
    expect([perAdult(12, 3, "sv"), perAdult(9, 2, "sv"), perAdult(9, 2, "en"), perAdult(10, 3, "sv"), perAdult(5, 0, "sv")]).toEqual(["4", "4,5", "4.5", "3,3", "5"]);
    const now = new Date("2026-12-15T12:00:00Z");
    expect(whenText(new Date("2026-12-15T08:30:00Z"), now, "sv")).toBe("09:30");
    expect(whenText(new Date("2026-12-14T08:30:00Z"), now, "sv")).toBe("14 dec 09:30");
  });

  it("en utflykt som började en tidigare dag och inte är avslutad har glömts", () => {
    const now = new Date("2026-12-15T07:00:00Z");
    expect(isOverdue({ startedAt: new Date("2026-12-15T06:00:00Z"), returnedAt: null }, now)).toBe(false);
    expect(isOverdue({ startedAt: new Date("2026-12-14T13:00:00Z"), returnedAt: null }, now)).toBe(true);
    expect(isOverdue({ startedAt: new Date("2026-12-14T13:00:00Z"), returnedAt: new Date("2026-12-14T15:00:00Z") }, now)).toBe(false);
    // Strax efter midnatt svensk tid är gårdagens utflykt försenad, även om det är samma dygn i UTC.
    expect(isOverdue({ startedAt: new Date("2026-12-14T22:30:00Z"), returnedAt: null }, new Date("2026-12-14T23:30:00Z"))).toBe(true);
  });
});

describe("utflyktsmålet", () => {
  const schema = siteSchema(DEFAULT_CONTENT.hazards.map((h) => h.key));
  it("har ett namn, och står det risker ska det stå hur ni gör", () => {
    expect(schema.parse({ name: " Storskogen ", hazards: [], measures: "" })).toEqual({ name: "Storskogen", hazards: [], measures: "" });
    expect(schema.parse({ name: "Sjön", hazards: ["vatten"], measures: "En vuxen står vid bryggan." })).toMatchObject({ hazards: ["vatten"] });
    expect(firstError(schema.safeParse({ name: "S", hazards: [], measures: "" }).error!, m)).toBe("Skriv vad målet heter.");
    expect(firstError(schema.safeParse({ name: "Sjön", hazards: ["vatten"], measures: "" }).error!, m)).toBe("Skriv hur ni gör med riskerna på platsen.");
    expect(schema.safeParse({ name: "Sjön", hazards: ["hittepa"], measures: "Text" }).success).toBe(false);
  });
});

describe("mobilens nyckel", () => {
  it("är en slumpad nyckel av rimlig längd, inget annat", () => {
    expect(PHONE_KEY.test("3f1c2b6e-8a55-4f0e-9d1c-7b2a6c0e4d11")).toBe(true);
    expect(PHONE_KEY.test("kort")).toBe(false);
    expect(PHONE_KEY.test("3f1c2b6e-8a55-4f0e-9d1c-7b2a6c0e4d11; DROP")).toBe(false);
  });

  it("varje text finns på båda språken", () => {
    expect(Object.keys(messages.en).sort()).toEqual(Object.keys(messages.sv).sort());
  });
});
