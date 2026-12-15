import { describe, expect, it } from "vitest";
import { contentProblems, handledFor, type LogsContent } from "../content";
import { logsContent } from "../content-for";
import { DEFAULT_CONTENT } from "../defaults";
import { messages } from "../messages";
import { clientIdOf, formatValue, isDue, limitText, lowerFirst, measuredTime, OFFLINE_MAX_DAYS, parseValue, pointSchema, pointState, readReadings, stateLabel, strictProblem, valueText, withinLimits } from "../rules";

// Loggarnas regler (docs/loggar.md): hur ett värde läses och skrivs, gränserna, när det är dags att mäta,
// och det som skickas in.
const m = messages.sv;

describe("ett värde", () => {
  it("skrivs med komma eller punkt, med vanligt eller långt minustecken", () => {
    expect(["4", "4,5", "4.5", " 8 ", "-18", "−18,5", "–2", "+60", "0", "123456,78", "1 000"].map(parseValue)).toEqual([4, 4.5, 4.5, 8, -18, -18.5, -2, 60, 0, 123456.78, 1000]);
    for (const bad of ["", "fyra", "4,5,6", "4,555", "1234567", "4°", "--4", "4e2", "NaN"]) expect(parseValue(bad), bad).toBeNull();
  });

  it("visas med komma på svenska, punkt på engelska och ett riktigt minustecken", () => {
    expect([formatValue(4.5, "sv"), formatValue(4.5, "en"), formatValue(-18, "sv"), formatValue(7.25, "sv"), formatValue(60, "sv")]).toEqual(["4,5", "4.5", "−18", "7,25", "60"]);
    expect(valueText(-18.5, "°C", "sv")).toBe("−18,5 °C");
    expect(valueText(7, "", "sv")).toBe("7");
  });
});

describe("gränserna", () => {
  it("ett värde på gränsen är inom den, och en gräns som saknas gäller inte", () => {
    expect([7.9, 8, 8.1].map((v) => withinLimits(v, { min: null, max: 8 }))).toEqual([true, true, false]);
    expect([59.9, 60].map((v) => withinLimits(v, { min: 60, max: null }))).toEqual([false, true]);
    expect([5.9, 6, 8, 8.1].map((v) => withinLimits(v, { min: 6, max: 8 }))).toEqual([false, true, true, false]);
    expect(withinLimits(-500, { min: null, max: null })).toBe(true);
    expect(withinLimits(-19, { min: null, max: -18 })).toBe(true);
    expect(withinLimits(-17, { min: null, max: -18 })).toBe(false);
  });

  it("står i ord", () => {
    expect(limitText({ min: null, max: 8 }, "°C", m, "sv")).toBe("Högst 8 °C");
    expect(limitText({ min: 60, max: null }, "°C", m, "sv")).toBe("Minst 60 °C");
    expect(limitText({ min: 6, max: 8 }, "bar", m, "sv")).toBe("Mellan 6 och 8 bar");
    expect(limitText({ min: null, max: -18 }, "°C", m, "sv")).toBe("Högst −18 °C");
    expect(limitText({ min: null, max: null }, "°C", m, "sv")).toBe("Ingen gräns");
    expect(limitText({ min: 4.5, max: null }, "", messages.en, "en")).toBe("At least 4.5");
    // Mitt i en mening: liten bokstav först, men enheten som den är.
    expect(lowerFirst(limitText({ min: null, max: 8 }, "°C", m, "sv"))).toBe("högst 8 °C");
  });

  it("en sort med regel får en strängare gräns, men aldrig en mildare eller ingen", () => {
    const kyl = { key: "kyl", name: { sv: "Kyl", en: "Fridge" }, measure: "°C", max: 8, strict: true };
    const varm = { key: "varm", name: { sv: "Varmhållning", en: "Hot holding" }, measure: "°C", min: 60, strict: true };
    expect(strictProblem(kyl, { min: null, max: 8 })).toBeNull();
    expect(strictProblem(kyl, { min: 0, max: 4 })).toBeNull();
    expect(strictProblem(kyl, { min: null, max: 9 })).toBe("errStrict");
    expect(strictProblem(kyl, { min: null, max: null })).toBe("errStrict");
    expect(strictProblem(varm, { min: 65, max: null })).toBeNull();
    expect(strictProblem(varm, { min: 55, max: null })).toBe("errStrict");
    // Utan regel, och för en egen sort, är gränsen fri.
    expect(strictProblem({ ...kyl, strict: false }, { min: null, max: 20 })).toBeNull();
    expect(strictProblem(undefined, { min: null, max: null })).toBeNull();
  });
});

describe("dags att mäta", () => {
  // Svensk tid är en timme före UTC i december.
  const at = (day: string, hour: number) => new Date(`${day}T${String(hour - 1).padStart(2, "0")}:30:00Z`);
  const now = at("2026-12-15", 10);

  it("varje dag: inget värde i dag, räknat i svensk tid", () => {
    expect(isDue("daily", null, now)).toBe(true);
    expect(isDue("daily", at("2026-12-15", 7), now)).toBe(false);
    expect(isDue("daily", at("2026-12-14", 23), now)).toBe(true);
    // 00.30 svensk tid är dagen före i UTC, men samma dag i Sverige.
    expect(isDue("daily", new Date("2026-12-14T23:30:00Z"), now)).toBe(false);
  });

  it("två gånger om dagen: en gång före klockan 14 och en gång efter", () => {
    expect(isDue("twice", at("2026-12-15", 8), now)).toBe(false);
    expect(isDue("twice", at("2026-12-15", 8), at("2026-12-15", 15))).toBe(true);
    expect(isDue("twice", at("2026-12-15", 14), at("2026-12-15", 15))).toBe(false);
    expect(isDue("twice", at("2026-12-14", 16), now)).toBe(true);
    expect(isDue("twice", at("2026-12-14", 9), now)).toBe(true);
  });

  it("varje vecka och varje månad räknas från det senaste värdet, och vid behov är det aldrig dags", () => {
    expect(isDue("weekly", at("2026-12-09", 9), now)).toBe(false);
    expect(isDue("weekly", at("2026-12-08", 9), now)).toBe(true);
    expect(isDue("monthly", at("2026-11-16", 9), now)).toBe(false);
    expect(isDue("monthly", at("2026-11-15", 9), now)).toBe(true);
    expect(isDue("none", null, now)).toBe(false);
    expect(isDue("none", at("2020-01-01", 9), now)).toBe(false);
  });

  it("läget: utanför gränsen går före allt annat, och en ny mätpunkt är inte mätt än", () => {
    const reading = (ok: boolean, d: Date) => ({ ok, measuredAt: d });
    expect(pointState("daily", reading(false, at("2026-12-15", 9)), now)).toBe("out");
    expect(pointState("none", reading(false, at("2026-12-01", 9)), now)).toBe("out");
    expect(pointState("daily", reading(true, at("2026-12-15", 9)), now)).toBe("ok");
    expect(pointState("daily", reading(true, at("2026-12-14", 9)), now)).toBe("due");
    expect(pointState("daily", null, now)).toBe("new");
    expect(pointState("none", null, now)).toBe("ok");
    expect((["out", "due", "new", "ok"] as const).map((s) => stateLabel(s, m))).toEqual(["Utanför gränsen", "Dags att mäta", "Inte mätt än", "I ordning"]);
  });
});

describe("det som skickas in", () => {
  it("en mätpunkt: namn, gränser som tal och hur ofta", () => {
    const first = (input: Record<string, string>) => {
      const r = pointSchema.safeParse(input);
      return r.success ? null : r.error.issues[0]!.message;
    };
    const ok = { name: "Kylrum 1", measure: "°C", max: "8", every: "daily" };
    expect(pointSchema.parse(ok)).toEqual({ name: "Kylrum 1", kind: "", measure: "°C", min: null, max: 8, every: "daily", placeId: "" });
    expect(pointSchema.parse({ ...ok, min: "−2,5", max: "4,5" })).toMatchObject({ min: -2.5, max: 4.5 });
    expect(first({ ...ok, name: "K" })).toBe("errName");
    expect(first({ ...ok, max: "åtta" })).toBe("errLimit");
    expect(first({ ...ok, min: "9", max: "8" })).toBe("errLimitOrder");
    expect(first({ ...ok, every: "ibland" })).toBe("errEvery");
    expect(first({ ...ok, measure: "grader Celsius" })).toBe("errMeasure");
    // Ingen gräns alls går bra: då loggas värdet bara.
    expect(first({ name: "Elmätaren", every: "monthly" })).toBeNull();
  });

  it("mätvärdena läses för mätpunkterna på servern: tomma hoppas över, och utanför gränsen krävs vad som gjordes", () => {
    const points = [
      { id: "a", min: null, max: 8, handled: ["Flyttade maten", "Mäter igen snart"] },
      { id: "b", min: 60, max: null, handled: ["Värmde upp"] },
      { id: "c", min: null, max: null, handled: ["Rättade till det"] },
    ];
    const form = (fields: Record<string, string>) => {
      const f = new FormData();
      for (const [k, v] of Object.entries(fields)) f.set(k, v);
      return f;
    };
    expect(readReadings(points, form({ v_a: "4,5", v_b: "", v_c: " 12 ", n_c: " Efter service " }))).toEqual({ readings: [{ pointId: "a", value: 4.5, handled: "", note: "" }, { pointId: "c", value: 12, handled: "", note: "Efter service" }] });
    // Utanför gränsen: valet skickas som nummer i listan, och texten kommer från servern.
    expect(readReadings(points, form({ v_a: "9", h_a: "1", n_a: "Dörren stod öppen" }))).toEqual({ readings: [{ pointId: "a", value: 9, handled: "Mäter igen snart", note: "Dörren stod öppen" }] });
    expect(readReadings(points, form({ v_a: "9" }))).toEqual({ error: "errHandled", pointId: "a" });
    expect(readReadings(points, form({ v_a: "9", h_a: "7" }))).toEqual({ error: "errHandled", pointId: "a" });
    expect(readReadings(points, form({ v_a: "9", h_a: "Slängde allt" }))).toEqual({ error: "errHandled", pointId: "a" });
    expect(readReadings(points, form({ v_b: "varmt" }))).toEqual({ error: "errValue", pointId: "b" });
    expect(readReadings(points, form({}))).toEqual({ error: "errNothing" });
    // Ett värde för en mätpunkt som inte hör hit läses aldrig.
    expect(readReadings(points, form({ v_x: "4" }))).toEqual({ error: "errNothing" });
    // Inom gränsen sparas inget val, även om ett skickas.
    expect(readReadings(points, form({ v_a: "4", h_a: "0" }))).toEqual({ readings: [{ pointId: "a", value: 4, handled: "", note: "" }] });
  });
});

describe("utan täckning", () => {
  const now = new Date("2026-12-15T10:00:00Z");

  it("värdet räknas från när det mättes, om mobilens tid går att lita på", () => {
    const at = (raw: string | null) => measuredTime(raw, now).toISOString();
    expect(at("2026-12-15T07:30:00.000Z")).toBe("2026-12-15T07:30:00.000Z");
    expect(at("2026-12-14T18:00:00.000Z")).toBe("2026-12-14T18:00:00.000Z");
    // Högst tre dygn gammalt. Äldre än så, i framtiden eller oläsligt: då gäller nu.
    expect(OFFLINE_MAX_DAYS).toBe(3);
    expect(at("2026-12-12T10:00:00.000Z")).toBe("2026-12-12T10:00:00.000Z");
    expect(at("2026-12-12T09:59:59.000Z")).toBe(now.toISOString());
    expect(at("2026-12-15T10:00:01.000Z")).toBe(now.toISOString());
    expect(at("2030-01-01T00:00:00.000Z")).toBe(now.toISOString());
    for (const bad of ["", "igår", null, "2026-13-45"]) expect(at(bad), String(bad)).toBe(now.toISOString());
  });

  it("omgångens id från mobilen ska se ut som ett id", () => {
    expect(clientIdOf("3f2c1a9e-7b1d-4c2a-9f0e-1a2b3c4d5e6f")).toBe("3f2c1a9e-7b1d-4c2a-9f0e-1a2b3c4d5e6f");
    for (const bad of ["", "kort", "med mellanslag i sig", "x".repeat(65), null, 12, "a'; DROP TABLE--"]) expect(clientIdOf(bad), String(bad)).toBeNull();
  });
});

describe("innehållet", () => {
  it("modulens eget är i ordning, och gäller när paketet inte har något", () => {
    expect(contentProblems(DEFAULT_CONTENT)).toEqual([]);
    expect(DEFAULT_CONTENT.kinds.map((k) => [k.key, k.measure])).toEqual([["temperatur", "°C"], ["luftfuktighet", "%"], ["tryck", "bar"]]);
    // Modulens egna sorter har inga regler för gränserna: de sätter företaget.
    expect(DEFAULT_CONTENT.kinds.some((k) => k.strict || k.min !== undefined || k.max !== undefined)).toBe(false);
    expect(logsContent("general")).toBe(DEFAULT_CONTENT);
    expect(handledFor(DEFAULT_CONTENT, "temperatur").map((t) => t.sv)).toEqual(["Rättade till det direkt", "Mäter igen snart", "Behöver ses över"]);
  });

  it("en sort kan ha egna val för vad som gjordes, och fel i innehållet hittas", () => {
    const t = (sv: string) => ({ sv, en: sv });
    const c: LogsContent = { kinds: [{ key: "kyl", name: t("Kyl"), measure: "°C", max: 8, strict: true, every: "twice", handled: [t("Flyttade maten")] }], handled: [t("Rättade till det")] };
    expect(contentProblems(c)).toEqual([]);
    expect(handledFor(c, "kyl").map((x) => x.sv)).toEqual(["Flyttade maten"]);
    expect(handledFor(c, "egen").map((x) => x.sv)).toEqual(["Rättade till det"]);
    const bad: LogsContent = {
      kinds: [c.kinds[0]!, c.kinds[0]!, { key: "Fel", name: t("X"), measure: "°C" }, { key: "regel", name: t("Regel"), measure: "°C", strict: true }, { key: "bakfram", name: t("Bak"), measure: "°C", min: 9, max: 8 }, { key: "tom", name: t("Tom"), measure: "°C", handled: [] }],
      handled: [],
    };
    expect(contentProblems(bad)).toHaveLength(6);
  });
});
