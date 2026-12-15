import { describe, expect, it } from "vitest";
import { packOf } from "@/packs/registry";
import { contentProblems, type CrisisContent } from "../content";
import { crisisContent } from "../content-for";
import { DEFAULT_CONTENT } from "../defaults";
import { messages } from "../messages";
import { contactSchema, NATIONAL_NUMBERS, nextReview, planState, shownRoutines, splitSteps, stateLabel, stateTone, stepsSchema, telHref } from "../rules";

// Krisplanens regler (docs/krisplan.md): rutinernas steg, telefonlistan och när planen ska gås igenom.
const m = messages.sv;

describe("innehållet", () => {
  it("modulens eget innehåll har tre rutiner för vilken arbetsplats som helst, och gäller när paketet inte har något", () => {
    expect(contentProblems(DEFAULT_CONTENT)).toEqual([]);
    expect(DEFAULT_CONTENT.routines.map((r) => [r.key, r.steps.length])).toEqual([["brand", 6], ["olycka", 8], ["hot", 6]]);
    expect(crisisContent("general")).toBe(DEFAULT_CONTENT);
    expect(crisisContent("finns-inte")).toBe(DEFAULT_CONTENT);
    expect(crisisContent("kitchen")).toBe(packOf("kitchen").content.crisis);
    expect(contentProblems(crisisContent("kitchen"))).toEqual([]);
  });

  it("hittar dubbla nycklar, saknad text och rutiner med för få steg", () => {
    const step = { sv: "Ring 112.", en: "Ring 112." };
    const bad: CrisisContent = {
      routines: [
        { key: "brand", title: { sv: "Det brinner", en: "" }, steps: [step, step] },
        { key: "brand", title: { sv: "Brand", en: "Fire" }, steps: [step] },
        { key: "Fel Nyckel", title: { sv: "Hot", en: "Threats" }, steps: [step, { sv: "Ring den ansvariga.", en: "" }] },
      ],
      contacts: [{ sv: "Ägaren", en: "" }],
      privacy: { sv: "", en: "" },
    };
    const found = contentProblems(bad).join(" ");
    for (const part of ["saknar rubrik", "finns två gånger (brand)", "mellan två och tolv steg", "(Fel Nyckel)", "har ett steg som saknar text", "förslagen till telefonlistan", "raden om vilka nummer"]) expect(found, part).toContain(part);
    expect(contentProblems({ ...DEFAULT_CONTENT, routines: [] })).toEqual(["crisis: innehållet ska ha mellan en och tio rutiner."]);
  });
});

describe("rutinerna", () => {
  it("ett steg per rad: tomma rader och numrering i början tas bort", () => {
    expect(splitSteps("1. Ring 112\n\n2) Rädda\n- Varna\n• Larma\n  Släck  \n")).toEqual(["Ring 112", "Rädda", "Varna", "Larma", "Släck"]);
    expect(splitSteps("")).toEqual([]);
    expect(splitSteps(Array.from({ length: 30 }, (_, i) => `Steg ${i}`).join("\n"))).toHaveLength(20);
  });

  it("enhetens egna steg visas där de finns, annars förslaget på rätt språk", () => {
    const shown = shownRoutines(DEFAULT_CONTENT, new Map([["hot", "Gå därifrån\nRing Anna"], ["finns-inte", "Hej\nHopp"]]), "sv");
    expect(shown.map((r) => [r.key, r.title, r.own, r.steps.length])).toEqual([["brand", "Det brinner", false, 6], ["olycka", "En allvarlig olycka eller akut sjukdom", false, 8], ["hot", "Hot eller våld", true, 2]]);
    expect(shown[2]!.steps).toEqual(["Gå därifrån", "Ring Anna"]);
    expect(shownRoutines(DEFAULT_CONTENT, new Map(), "en")[0]).toMatchObject({ title: "There is a fire", own: false });
    // En sparad rutin utan steg räknas inte som egen.
    expect(shownRoutines(DEFAULT_CONTENT, new Map([["brand", "\n \n"]]), "sv")[0]!.own).toBe(false);
  });

  it("stegen som skrivs in: minst två, och inget för långt", () => {
    expect(stepsSchema.safeParse("Ring 112\nRing Anna").data).toEqual(["Ring 112", "Ring Anna"]);
    expect(stepsSchema.safeParse("Bara ett steg").success).toBe(false);
    expect(stepsSchema.safeParse(`Ring 112\n${"x".repeat(401)}`).success).toBe(false);
    expect(stepsSchema.safeParse("x".repeat(6001)).success).toBe(false);
  });
});

describe("telefonlistan", () => {
  it("ett nummer har någon det går till, och siffror", () => {
    expect(contactSchema.safeParse({ label: " Ägaren Maria ", phone: " 070-174 06 12 " }).data).toEqual({ label: "Ägaren Maria", phone: "070-174 06 12" });
    expect(contactSchema.safeParse({ label: "Jouren", phone: "+46 (0)31 390 06 40" }).success).toBe(true);
    const err = (v: object) => contactSchema.safeParse(v).error?.issues[0]?.message;
    expect(err({ label: "A", phone: "112" })).toBe("errLabel");
    expect(err({ label: "Ägaren", phone: "ring mig" })).toBe("errPhone");
    expect(err({ label: "Ägaren", phone: "12" })).toBe("errPhone");
    expect(err({ label: "Ägaren", phone: "070-174 06 12 eller mejl" })).toBe("errPhone");
  });

  it("numren går att ringa med ett tryck, och de fyra som alltid står med är rätt", () => {
    expect(telHref("070-174 06 12")).toBe("tel:0701740612");
    expect(telHref("+46 (0)31 390 06 40")).toBe("tel:+460313900640");
    expect(NATIONAL_NUMBERS.map((n) => n.phone)).toEqual(["112", "114 14", "1177", "010-456 67 00"]);
    expect(NATIONAL_NUMBERS.every((n) => n.label.sv && n.label.en)).toBe(true);
  });
});

describe("läget", () => {
  it("krisplanen gås igenom ett år efter att den fastställdes", () => {
    expect(nextReview("2026-02-28")).toBe("2027-02-28");
    expect(planState(null, "2026-12-15", 30)).toEqual({ kind: "never" });
    expect(planState("2026-10-15", "2026-12-15", 30)).toMatchObject({ kind: "planned", nextAt: "2027-10-15", adoptedAt: "2026-10-15" });
    expect(planState("2026-01-10", "2026-12-15", 30)).toMatchObject({ kind: "soon", nextAt: "2027-01-10" });
    expect(planState("2025-12-14", "2026-12-15", 30)).toMatchObject({ kind: "late", nextAt: "2026-12-14" });
    expect(planState("2025-12-15", "2026-12-15", 30).kind).toBe("soon");
  });

  it("läget har alltid ett ord", () => {
    const states = [planState(null, "2026-12-15", 30), planState("2026-10-15", "2026-12-15", 30), planState("2026-01-10", "2026-12-15", 30), planState("2025-01-10", "2026-12-15", 30)];
    expect(states.map((s) => [stateLabel(s, m), stateTone(s)])).toEqual([["Inte fastställd", "warn"], ["Fastställd", "ok"], ["Gås igenom snart", "warn"], ["Ska gås igenom", "danger"]]);
  });
});
