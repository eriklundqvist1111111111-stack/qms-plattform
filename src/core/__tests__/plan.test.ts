import { describe, expect, it } from "vitest";
import { availableModules, enabledModules, isModuleOn, offeredModules, toggled, type ModuleDef } from "../modules";
import { extendedIncluded, isIncluded, planFrom, planOf, prunedLevels, prunedModules } from "../plan";

// Avtalet (docs/kunder.md): ägaren bestämmer vilka moduler som ingår, och kunden slår av och på bland dem.
const mod = (key: string, extra: Partial<ModuleDef> = {}) => ({ key, name: { sv: key, en: key }, short: { sv: "", en: "" }, menu: { label: { sv: key, en: key }, icon: "blocks" }, ...extra }) as ModuleDef;
const ALL = [mod("documents", { extended: { sv: "Mer", en: "More" } }), mod("reports", { extended: { sv: "Mer", en: "More" } }), mod("equipment"), mod("changes"), mod("lab", { demoOnly: true })];

describe("avtalet: vad som ingår", () => {
  it("tomt betyder att allt ingår, och det sparade läses försiktigt", () => {
    for (const raw of [null, undefined, "allt", 7, []]) expect(planOf(raw), String(raw)).toBeNull();
    expect(planOf({ modules: ["documents", "equipment", "documents", 5, "Fel Nyckel"], extended: ["documents", "reports"] })).toEqual({ modules: ["documents", "equipment"], extended: ["documents"] });
    expect(planOf({})).toEqual({ modules: [], extended: [] });
    const plan = planOf({ modules: ["documents", "equipment"], extended: [] });
    expect([isIncluded({ plan }, "documents"), isIncluded({ plan }, "reports"), isIncluded({ plan: null }, "reports"), isIncluded({}, "reports")]).toEqual([true, false, true, true]);
    expect([extendedIncluded({ plan }, "documents"), extendedIncluded({ plan: null }, "documents")]).toEqual([false, true]);
    // Demon har alltid allt.
    expect([isIncluded({ isDemo: true, plan }, "reports"), extendedIncluded({ isDemo: true, plan }, "documents")]).toEqual([true, true]);
  });

  it("ägarens formulär blir ett avtal: valda moduler i registrets ordning, och Utökad bara där den finns och modulen ingår", () => {
    const known = ALL.filter((m) => !m.demoOnly);
    expect(planFrom({ all: true, modules: ["documents"], extended: [] }, known)).toBeNull();
    expect(planFrom({ all: false, modules: ["equipment", "documents", "finns-inte", "lab"], extended: ["documents", "reports", "equipment"] }, known)).toEqual({ modules: ["documents", "equipment"], extended: ["documents"] });
    expect(planFrom({ all: false, modules: [], extended: [] }, known)).toEqual({ modules: [], extended: [] });
  });

  it("kunden kan bara slå på det som ingår, och det som inte ingår finns kvar att visa under Moduler", () => {
    const plan = planOf({ modules: ["documents", "equipment"], extended: [] });
    const company = { isDemo: false, modules: ["documents"], plan };
    expect(availableModules(ALL, company).map((m) => m.key)).toEqual(["documents", "equipment"]);
    expect(offeredModules(ALL, company).map((m) => m.key)).toEqual(["documents", "reports", "equipment", "changes"]);
    expect(toggled(ALL, company, "equipment", true)).toEqual(["documents", "equipment"]);
    expect(toggled(ALL, company, "reports", true)).toBeNull();
    // En modul som står som påslagen men inte ingår räknas inte som på.
    const stale = { isDemo: false, modules: ["documents", "reports"], plan };
    expect(enabledModules(ALL, stale).map((m) => m.key)).toEqual(["documents"]);
    expect(isModuleOn(ALL, stale, "reports")).toBe(false);
    // Utan avtal fungerar allt som förut.
    expect(toggled(ALL, { isDemo: false, modules: [] }, "reports", true)).toEqual(["reports"]);
    expect(toggled(ALL, { isDemo: true, modules: [], plan }, "lab", true)).toEqual(["lab"]);
  });

  it("när avtalet krymper stängs det av som inte längre ingår, och Utökad går tillbaka till Enkel", () => {
    const plan = planOf({ modules: ["documents", "equipment"], extended: [] });
    expect(prunedModules(["documents", "reports", "equipment"], plan)).toEqual(["documents", "equipment"]);
    expect(prunedModules(["documents", "reports"], null)).toEqual(["documents", "reports"]);
    expect(prunedLevels({ documents: "extended", reports: "extended" }, plan)).toBeNull();
    expect(prunedLevels({ documents: "extended", reports: "extended" }, planOf({ modules: ["documents", "reports"], extended: ["reports"] }))).toEqual({ reports: "extended" });
    expect(prunedLevels({ documents: "extended" }, null)).toEqual({ documents: "extended" });
    expect(prunedLevels({}, null)).toBeNull();
  });
});
