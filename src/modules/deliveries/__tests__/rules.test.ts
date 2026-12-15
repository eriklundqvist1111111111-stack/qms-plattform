import { describe, expect, it } from "vitest";
import { clientIdOf, measuredTime } from "@/core/offline-input";
import { packOf } from "@/packs/registry";
import { contentProblems, type DeliveriesContent } from "../content";
import { deliveriesContent } from "../content-for";
import { DEFAULT_CONTENT } from "../defaults";
import { formChecks, formReadings } from "../form-content";
import { messages } from "../messages";
import { isOk, issueText, limitText, matchSubject, outcomeLabel, problems, readDelivery, readingsLine, savedChecks, savedReadings, supplierSuggestions } from "../rules";

// Leveransernas regler (docs/leveranser.md): vad som skickas in, när en leverans får en anmärkning och hur
// den skrivs i avvikelsen.
const m = messages.sv;
const kitchen = packOf("kitchen").content.deliveries!;

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

const good = { supplier: "Mejeriet", outcome: "all", c_forpackning: "yes", c_datum: "yes" };

describe("innehållet", () => {
  it("modulens eget innehåll är en ankomstkontroll utan mätvärden, och gäller när paketet inte har något", () => {
    expect(contentProblems(DEFAULT_CONTENT)).toEqual([]);
    expect(DEFAULT_CONTENT.readings).toEqual([]);
    expect(DEFAULT_CONTENT.checks.map((c) => c.key)).toEqual(["ratt-vara", "hel", "papper"]);
    expect(deliveriesContent("general")).toBe(DEFAULT_CONTENT);
    expect(deliveriesContent("finns-inte")).toBe(DEFAULT_CONTENT);
    expect(deliveriesContent("kitchen")).toBe(kitchen);
  });

  it("hittar dubbla nycklar, saknad text, mätvärden utan gräns och frågor utan frågetecken", () => {
    const bad: DeliveriesContent = {
      readings: [{ key: "kyl", label: { sv: "Kylvaror", en: "" }, measure: "°C" }, { key: "kyl", label: { sv: "Kyl", en: "Chilled" }, measure: "°C", min: 9, max: 8 }],
      checks: [{ key: "Fel Nyckel", text: { sv: "Var allt bra", en: "Was all well?" } }],
    };
    const found = contentProblems(bad).join(" ");
    for (const part of ["saknar namn", "saknar gräns", "finns två gånger (kyl)", "lägsta gräns över den högsta", "(Fel Nyckel)", "sluta med ett frågetecken"]) expect(found, part).toContain(part);
    expect(contentProblems({ readings: [], checks: [] })).toEqual(["deliveries: innehållet ska ha mellan en och sex frågor."]);
  });

  it("formuläret får gränsen i ord och hjälptexten", () => {
    expect(formReadings(kitchen, m, "sv").map((r) => [r.key, r.limit, r.max])).toEqual([["kyl", "Högst 8 °C", 8], ["frys", "Högst −15 °C", -15]]);
    expect(formReadings(kitchen, m, "sv")[1]!.help).toBe("Ska hålla −18 °C. Upp till −15 °C godtas en kort stund under transporten.");
    expect(formChecks(kitchen, "en")[0]).toEqual({ key: "forpackning", text: "Were the packages whole and clean?" });
    expect(limitText({ min: 2, max: 8 }, "°C", m, "sv")).toBe("Mellan 2 och 8 °C");
    expect(limitText({ min: 60, max: null }, "°C", m, "sv")).toBe("Minst 60 °C");
  });
});

describe("det som skickas in", () => {
  it("en leverans utan anmärkning: tomma mätvärden betyder att det inte kom några sådana varor", () => {
    const res = readDelivery(kitchen, form({ ...good, supplier: "  Mejeriet  ", what: "Mjölk och ost", r_kyl: "4,5", r_frys: "" }), "sv");
    expect(res).toEqual({
      input: {
        supplier: "Mejeriet", what: "Mjölk och ost", outcome: "all", note: "",
        readings: [{ key: "kyl", label: "Kylvaror", value: 4.5, measure: "°C", min: null, max: 8, ok: true }],
        checks: [{ key: "forpackning", text: "Var förpackningarna hela och rena?", ok: true }, { key: "datum", text: "Var datum och märkning i ordning?", ok: true }],
      },
    });
    expect("input" in res && isOk(res.input)).toBe(true);
  });

  it("felen kommer uppifrån och ner: leverantören, värdena, frågorna och sist valet", () => {
    const err = (fields: Record<string, string>) => {
      const res = readDelivery(kitchen, form(fields), "sv");
      return "error" in res ? res.error : null;
    };
    expect(err({})).toBe("errSupplier");
    expect(err({ ...good, supplier: "M" })).toBe("errSupplier");
    expect(err({ ...good, what: "x".repeat(201) })).toBe("errWhat");
    expect(err({ supplier: "Mejeriet", r_kyl: "kallt" })).toBe("errValue");
    expect(err({ supplier: "Mejeriet", r_kyl: "4", c_forpackning: "yes" })).toBe("errCheck");
    expect(err({ supplier: "Mejeriet", c_forpackning: "yes", c_datum: "kanske" })).toBe("errCheck");
    expect(err({ supplier: "Mejeriet", c_forpackning: "yes", c_datum: "no" })).toBe("errOutcome");
    expect(err({ ...good, outcome: "kastade" })).toBe("errOutcome");
    expect(err({ ...good, note: "x".repeat(501) })).toBe("errNote");
    expect(err(good)).toBeNull();
  });

  it("vad som mäts och frågas kommer från innehållet: fält som inte finns där sparas inte", () => {
    const res = readDelivery(DEFAULT_CONTENT, form({ supplier: "Stålgrossisten", outcome: "all", "c_ratt-vara": "yes", c_hel: "yes", c_papper: "yes", r_kyl: "40", c_hittepa: "no" }), "en");
    expect("input" in res && res.input.readings).toEqual([]);
    expect("input" in res && res.input.checks.map((c) => [c.key, c.text, c.ok])).toEqual([["ratt-vara", "Was it the right goods and the right quantity?", true], ["hel", "Were the goods whole and undamaged?", true], ["papper", "Were the delivery note and the labelling correct?", true]]);
  });
});

describe("anmärkningen", () => {
  const read = (fields: Record<string, string>) => {
    const res = readDelivery(kitchen, form(fields), "sv");
    if ("error" in res) throw new Error(res.error);
    return res.input;
  };

  it("gränsen: 8 °C är inom för kylvaror, och −15 °C för frysvaror, men inte varmare", () => {
    const ok = (fields: Record<string, string>) => isOk(read({ ...good, ...fields }));
    expect([ok({ r_kyl: "8" }), ok({ r_kyl: "8,1" }), ok({ r_frys: "-18" }), ok({ r_frys: "−15" }), ok({ r_frys: "-14,9" })]).toEqual([true, false, true, true, false]);
  });

  it("ett värde utanför gränsen, ett nej eller något som skickas tillbaka ger en anmärkning", () => {
    expect(problems(read({ ...good, r_kyl: "4" }), m, "sv")).toEqual([]);
    const d = read({ supplier: "Grossisten", what: "Kyckling och glass.", r_kyl: "11", r_frys: "-12,5", c_forpackning: "no", c_datum: "yes", outcome: "part", note: "Chauffören tog med sig kycklingen" });
    expect(isOk(d)).toBe(false);
    expect(problems(d, m, "sv")).toEqual(["Kylvaror 11 °C (högst 8 °C)", "Frysvaror −12,5 °C (högst −15 °C)", "Var förpackningarna hela och rena? Nej", "Skickade tillbaka en del"]);
    expect(issueText(d, m, "sv")).toBe("Leverans från Grossisten: Kylvaror 11 °C (högst 8 °C). Frysvaror −12,5 °C (högst −15 °C). Var förpackningarna hela och rena? Nej. Skickade tillbaka en del. Det som kom: Kyckling och glass. Chauffören tog med sig kycklingen.");
    // Att skicka tillbaka allt är en anmärkning även när inget mättes.
    expect(problems(read({ ...good, outcome: "none" }), m, "sv")).toEqual(["Skickade tillbaka allt"]);
    expect(issueText(read({ ...good, outcome: "none" }), m, "sv")).toBe("Leverans från Mejeriet: Skickade tillbaka allt.");
    expect(problems(d, messages.en, "en")[0]).toBe("Kylvaror 11 °C (at most 8 °C)");
    expect([outcomeLabel("all", m), outcomeLabel("part", m), outcomeLabel("none", m)]).toEqual(["Tog emot allt", "Skickade tillbaka en del", "Skickade tillbaka allt"]);
  });

  it("det som är sparat läses försiktigt, och skrivs på en rad", () => {
    const d = read({ ...good, r_kyl: "4", r_frys: "-18" });
    expect(savedReadings(JSON.parse(JSON.stringify(d.readings)))).toEqual(d.readings);
    expect(savedChecks(JSON.parse(JSON.stringify(d.checks)))).toEqual(d.checks);
    expect(readingsLine(d.readings, "sv")).toBe("Kylvaror 4 °C · Frysvaror −18 °C");
    expect(savedReadings("trasigt")).toEqual([]);
    expect(savedReadings([{ key: "kyl", value: "varmt" }, null])).toEqual([]);
    expect(savedChecks([{ key: "x" }])).toEqual([{ key: "x", text: "", ok: false }]);
  });
});

describe("leverantören", () => {
  it("förslagen kommer i ordning, utan dubbletter oavsett stora och små bokstäver", () => {
    expect(supplierSuggestions(["Mejeriet", " mejeriet ", "", "Grönsakshallen", "MEJERIET", "Åkes Fisk"])).toEqual(["Mejeriet", "Grönsakshallen", "Åkes Fisk"]);
    expect(supplierSuggestions(["A1", "B2", "C3"], 2)).toEqual(["A1", "B2"]);
  });

  it("namnet hittas i leverantörsregistret oavsett stora och små bokstäver, men inte på en del av namnet", () => {
    const items = [{ id: "1", name: "Mejeriet AB" }, { id: "2", name: "Åkes Fisk" }];
    expect(matchSubject(" mejeriet ab ", items)?.id).toBe("1");
    expect(matchSubject("ÅKES FISK", items)?.id).toBe("2");
    expect(matchSubject("Mejeriet", items)).toBeNull();
  });
});

describe("det som kommer ur mobilens kö", () => {
  const now = new Date("2026-12-15T12:00:00Z");

  it("tiden gäller om den är högst tre dygn gammal och inte i framtiden", () => {
    expect(measuredTime("2026-12-14T07:30:00Z", now).toISOString()).toBe("2026-12-14T07:30:00.000Z");
    for (const raw of ["2026-12-11T11:00:00Z", "2026-12-15T12:00:01Z", "i går", "", null]) expect(measuredTime(raw, now), String(raw)).toBe(now);
  });

  it("mobilens id ska se ut som ett id", () => {
    expect(clientIdOf("3f2b8c1e-aaaa-bbbb-cccc-1234567890ab")).toBe("3f2b8c1e-aaaa-bbbb-cccc-1234567890ab");
    for (const bad of ["kort", "med mellanslag i sig", 12345678, null, "x".repeat(65)]) expect(clientIdOf(bad), String(bad)).toBeNull();
  });
});
