import { describe, expect, it } from "vitest";
import { ALLERGENS, allergensOf, allergenText, containsAny } from "../list";
import { messages } from "../messages";
import { byHeading, CHANGE_DAYS, dishFields, dishSchema, listState, REVIEW_MONTHS, stateLabel, stateTone } from "../rules";

// Allergenlistans regler (docs/allergener.md): de 14 allergenerna, vad en rätt är, och när listan ska kontrolleras.
const m = messages.sv;
const today = "2026-12-15";
const at = (day: string) => new Date(`${day}T09:00:00Z`);

describe("de 14 allergenerna", () => {
  it("står i förordningens ordning, med fasta nycklar och namn på båda språken", () => {
    // Förordning (EU) nr 1169/2011, bilaga II, punkt 1 till 14.
    expect(ALLERGENS.map((a) => a.key)).toEqual(["gluten", "kraftdjur", "agg", "fisk", "jordnotter", "soja", "mjolk", "notter", "selleri", "senap", "sesam", "sulfit", "lupin", "blotdjur"]);
    expect(ALLERGENS.map((a) => a.name.sv)).toEqual(["Gluten", "Kräftdjur", "Ägg", "Fisk", "Jordnötter", "Soja", "Mjölk", "Nötter", "Selleri", "Senap", "Sesamfrön", "Svaveldioxid och sulfiter", "Lupin", "Blötdjur"]);
    for (const a of ALLERGENS) for (const t of [a.name, a.short, ...(a.detail ? [a.detail] : [])]) expect(t.sv.trim() && t.en.trim(), a.key).toBeTruthy();
    // Gränsen för sulfiter står i förordningen: över 10 mg per kg eller liter.
    expect(ALLERGENS.find((a) => a.key === "sulfit")!.detail!.sv).toContain("över 10 mg per kg eller liter");
  });

  it("en rätts allergener står i listans ordning och i ord, och okända nycklar hoppas över", () => {
    expect(allergensOf(["mjolk", "gluten", "finns-inte"]).map((a) => a.key)).toEqual(["gluten", "mjolk"]);
    expect(allergenText(["mjolk", "gluten", "agg"], "sv", m)).toBe("Gluten, ägg och mjölk");
    expect(allergenText(["fisk"], "sv", m)).toBe("Fisk");
    expect(allergenText([], "sv", m)).toBe("Inga av de 14 allergenerna");
    expect(allergenText(["agg", "mjolk"], "en", messages.en)).toBe("Eggs and milk");
    expect(containsAny(["gluten", "mjolk"], ["mjolk"])).toBe(true);
    expect(containsAny(["gluten", "mjolk"], ["fisk", "agg"])).toBe(false);
    expect(containsAny([], ["fisk"])).toBe(false);
  });
});

describe("en rätt", () => {
  const first = (input: Record<string, unknown>) => {
    const r = dishSchema.safeParse(input);
    return r.success ? null : r.error.issues[0]!.message;
  };

  it("sparas bara när någon har tänkt efter: minst en allergen, eller Inga av de 14", () => {
    expect(dishSchema.parse({ name: " Köttbullar ", heading: "Lunch", allergens: ["mjolk", "gluten", "mjolk", "okänd"], guestNote: "Kan fås glutenfri" })).toEqual({ name: "Köttbullar", heading: "Lunch", allergens: ["mjolk", "gluten"], none: false, guestNote: "Kan fås glutenfri" });
    expect(dishSchema.parse({ name: "Fruktsallad", none: "1" })).toMatchObject({ allergens: [], none: true, heading: "", guestNote: "" });
    expect(first({ name: "Soppa" })).toBe("errAllergens");
    expect(first({ name: "Soppa", allergens: [] })).toBe("errAllergens");
    // Bara okända nycklar räknas som inga kryss.
    expect(first({ name: "Soppa", allergens: ["okänd"] })).toBe("errAllergens");
    expect(first({ name: "Soppa", allergens: ["selleri"], none: "1" })).toBe("errBoth");
    expect(first({ name: "", none: "1" })).toBe("errName");
    expect(first({ name: "x".repeat(81), none: "1" })).toBe("errName");
    expect(first({ name: "Soppa", heading: "x".repeat(41), none: "1" })).toBe("errHeading");
    expect(first({ name: "Soppa", guestNote: "x".repeat(121), none: "1" })).toBe("errGuestNote");
  });

  it("formulärets kryss läses som en lista", () => {
    const form = new FormData();
    form.set("name", "Räksmörgås");
    form.set("heading", "Lunch");
    form.append("allergens", "kraftdjur");
    form.append("allergens", "agg");
    form.append("allergens", "gluten");
    expect(dishSchema.parse(dishFields(form))).toMatchObject({ name: "Räksmörgås", allergens: ["kraftdjur", "agg", "gluten"], none: false });
    const none = new FormData();
    none.set("name", "Kaffe");
    none.set("none", "1");
    expect(dishSchema.parse(dishFields(none))).toMatchObject({ allergens: [], none: true });
  });

  it("står under sin rubrik, med dem utan rubrik först", () => {
    const d = (name: string, heading: string) => ({ name, heading });
    expect(byHeading([d("Bulle", "Fika"), d("Soppa", "Lunch"), d("Vatten", ""), d("Kaka", "Fika")]).map((g) => [g.heading, g.dishes.map((x) => x.name)])).toEqual([["", ["Vatten"]], ["Fika", ["Bulle", "Kaka"]], ["Lunch", ["Soppa"]]]);
    expect(byHeading([])).toEqual([]);
  });
});

describe("kontrollen", () => {
  it("en tom lista och en som aldrig är kontrollerad har ingen dag att passa", () => {
    expect(listState({ dishes: 0, reviewedAt: null, changedAt: null }, today)).toEqual({ kind: "empty", nextAt: null, late: false, reviewedAt: null });
    expect(listState({ dishes: 3, reviewedAt: null, changedAt: null }, today)).toEqual({ kind: "never", nextAt: null, late: false, reviewedAt: null });
    // Också en lista som har kontrollerats men sedan tömts är tom.
    expect(listState({ dishes: 0, reviewedAt: at("2026-12-01"), changedAt: null }, today).kind).toBe("empty");
  });

  it("hela listan kontrolleras var tredje månad", () => {
    expect(REVIEW_MONTHS).toBe(3);
    expect(listState({ dishes: 3, reviewedAt: at("2026-12-01"), changedAt: null }, today)).toEqual({ kind: "ok", nextAt: "2027-03-01", late: false, reviewedAt: "2026-12-01" });
    expect(listState({ dishes: 3, reviewedAt: at("2026-09-15"), changedAt: null }, today)).toMatchObject({ kind: "ok", nextAt: today, late: false });
    expect(listState({ dishes: 3, reviewedAt: at("2026-09-14"), changedAt: null }, today)).toMatchObject({ kind: "old", nextAt: "2026-12-14", late: true });
  });

  it("när menyn har ändrats ska listan kontrolleras inom en vecka, räknat från den första ändringen", () => {
    expect(CHANGE_DAYS).toBe(7);
    expect(listState({ dishes: 3, reviewedAt: at("2026-12-01"), changedAt: at("2026-12-10") }, today)).toEqual({ kind: "changed", nextAt: "2026-12-17", late: false, reviewedAt: "2026-12-01" });
    expect(listState({ dishes: 3, reviewedAt: at("2026-12-01"), changedAt: at("2026-12-08") }, today)).toMatchObject({ kind: "changed", nextAt: today, late: false });
    expect(listState({ dishes: 3, reviewedAt: at("2026-12-01"), changedAt: at("2026-12-07") }, today)).toMatchObject({ kind: "changed", late: true });
  });

  it("läget står med ett ord, och färgen följer hur bråttom det är", () => {
    expect((["empty", "never", "changed", "old", "ok"] as const).map((k) => stateLabel(k, m))).toEqual(["Tom", "Inte kontrollerad", "Menyn har ändrats", "Ska kontrolleras", "Kontrollerad"]);
    const tone = (kind: "empty" | "never" | "changed" | "old" | "ok", late = false) => stateTone({ kind, late, nextAt: null, reviewedAt: null });
    expect([tone("ok"), tone("empty"), tone("never"), tone("changed"), tone("changed", true), tone("old", true)]).toEqual(["ok", "neutral", "warn", "warn", "danger", "danger"]);
  });
});
