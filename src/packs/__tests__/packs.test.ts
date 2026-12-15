import { describe, expect, it } from "vitest";
import { activeAreas } from "@/core/guide";
import { CORE_FACTS } from "@/core/guide-store";
import { findPack, packProblems } from "@/core/packs";
import { contentProblems as checks } from "@/modules/checks/content";
import { contentProblems as documents } from "@/modules/documents/content";
import { contentProblems as competence } from "@/modules/competence/content";
import { contentProblems as compliance } from "@/modules/compliance/content";
import { contentProblems as crisis } from "@/modules/crisis/content";
import { contentProblems as deliveries } from "@/modules/deliveries/content";
import { contentProblems as equipment } from "@/modules/equipment/content";
import { contentProblems as logs } from "@/modules/logs/content";
import { contentProblems as fire } from "@/modules/fire/content";
import { HOOKS } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";
import { contentProblems as risks } from "@/modules/risks/content";
import { contentProblems as suppliers } from "@/modules/suppliers/content";
import { contentProblems as workenv } from "@/modules/workenv/content";
import { contentProblems as year } from "@/modules/year/content";
import { PACKS, packOf } from "../registry";

describe("branschpaketen", () => {
  it("varje paket är i ordning: nycklar, texter på båda språken, moduler och guidens frågor", () => {
    expect(packProblems(PACKS, MODULES, CORE_FACTS)).toEqual([]);
  });

  it("modulernas delar av paketen går att använda", () => {
    for (const p of PACKS) {
      const c = p.content;
      expect([...(c.documents ? documents(c.documents) : []), ...(c.year ? year(c.year) : []), ...(c.checks ? checks(c.checks) : []), ...(c.risks ? risks(c.risks) : []), ...(c.workenv ? workenv(c.workenv) : []), ...(c.fire ? fire(c.fire) : []), ...(c.competence ? competence(c.competence) : []), ...(c.suppliers ? suppliers(c.suppliers) : []), ...(c.equipment ? equipment(c.equipment) : []), ...(c.logs ? logs(c.logs) : []), ...(c.deliveries ? deliveries(c.deliveries) : []), ...(c.crisis ? crisis(c.crisis) : []), ...(c.compliance ? compliance(c.compliance, new Set(MODULES.flatMap((m) => m.evidence ?? []))) : [])], p.key).toEqual([]);
    }
  });

  it("varje uppgift som en modul säger sig kunna se har en krok som svarar", () => {
    for (const m of MODULES) if (m.facts?.length) expect(HOOKS[m.key]?.facts, m.key).toBeTypeOf("function");
  });

  it("en fråga som finns i flera paket är samma fråga", () => {
    const seen = new Map<string, unknown>();
    for (const p of PACKS) {
      // Guidens frågor och riskbedömningens frågor har var sin uppsättning nycklar.
      for (const [kind, list] of [["guide", p.guide.flatMap((a) => a.questions)], ["risks", (p.content.risks?.areas ?? []).flatMap((a) => a.questions)]] as const) {
        for (const q of list) {
          const key = `${kind}:${q.key}`;
          if (seen.has(key)) expect(seen.get(key), key).toBe(q);
          seen.set(key, q);
        }
      }
    }
  });

  it("ett okänt paket ger förvalet, Allmänt företag", () => {
    expect(packOf("finns-inte").key).toBe("general");
    expect(packOf(null).key).toBe("general");
    expect(findPack(PACKS, "documents").key).toBe("documents");
  });

  it("Bara dokumenten börjar med dokumenten och frågar inte om det som är avstängt", () => {
    const p = packOf("documents");
    expect(p.modules).toEqual(["documents"]);
    const keys = activeAreas(p.guide, p.modules).flatMap((a) => a.questions.map((q) => q.key));
    expect(keys).toContain("dokument.register");
    expect(keys).toContain("appen.personer");
    expect(keys).not.toContain("appen.aret");
    expect(keys).not.toContain("appen.platser");
  });

  it("Allmänt företag börjar med riskbedömningen, och guiden leder dit", () => {
    const p = packOf("general");
    expect(p.modules).toContain("risks");
    const q = activeAreas(p.guide, p.modules).flatMap((a) => a.questions).find((x) => x.key === "risker.bedomning")!;
    expect(q.auto?.fact).toBe("risks.done");
    expect(q.link?.href).toBe("/risks");
    // Utan modulen ställs frågan ändå, men utan länken.
    expect(activeAreas(p.guide, ["documents"]).flatMap((a) => a.questions).find((x) => x.key === "risker.bedomning")?.link).toBeUndefined();
  });

  it("Allmänt företag börjar med arbetsmiljön, och fyra av guidens frågor ser den", () => {
    const p = packOf("general");
    expect(p.modules).toContain("workenv");
    const questions = activeAreas(p.guide, p.modules).flatMap((a) => a.questions);
    const fact = (key: string) => questions.find((q) => q.key === key)?.auto?.fact;
    expect([fact("arbetsmiljo.policy"), fact("ansvar.uppgiftsfordelning"), fact("ansvar.skyddsombud"), fact("arbetsmiljo.uppfoljning")]).toEqual(["workenv.policy", "workenv.tasks", "workenv.rep", "workenv.review"]);
    expect(questions.find((q) => q.key === "arbetsmiljo.uppfoljning")?.link?.href).toBe("/workenv/review");
  });

  it("Allmänt företag börjar med brandskyddet, och tre av guidens frågor ser det", () => {
    const p = packOf("general");
    expect(p.modules).toContain("fire");
    const questions = activeAreas(p.guide, p.modules).flatMap((a) => a.questions);
    const fact = (key: string) => questions.find((q) => q.key === key)?.auto?.fact;
    expect([fact("ansvar.brand"), fact("brand.utbildning"), fact("brand.heta")]).toEqual(["fire.responsibility", "fire.practice", "fire.rules"]);
    // Att det står var utrustningen finns betyder inte att den finns: de frågorna besvarar man själv.
    expect([fact("brand.utrustning"), fact("brand.utrymning"), fact("brand.kontroll")]).toEqual([undefined, undefined, undefined]);
    expect(questions.find((q) => q.key === "brand.utrustning")?.link?.href).toBe("/fire");
  });

  it("Allmänt företag börjar med kompetensen, och guiden ser en klar introduktion", () => {
    const p = packOf("general");
    expect(p.modules).toContain("competence");
    const q = activeAreas(p.guide, p.modules).flatMap((x) => x.questions).find((x) => x.key === "arbetsmiljo.introduktion")!;
    expect(q.auto?.fact).toBe("competence.intro");
    expect(q.link?.href).toBe("/competence");
    // Utan modulen ställs frågan ändå, men utan länken.
    expect(activeAreas(p.guide, ["workenv"]).flatMap((x) => x.questions).find((x) => x.key === "arbetsmiljo.introduktion")?.link).toBeUndefined();
  });

  it("Leverantörer är inte med från början, och guidens fråga om dem ställs bara när modulen är på", () => {
    const p = packOf("general");
    expect(p.modules).not.toContain("suppliers");
    const find = (modules: string[]) => activeAreas(p.guide, modules).flatMap((x) => x.questions).find((x) => x.key === "kvalitet.leverantorer");
    expect(find(p.modules)).toBeUndefined();
    const q = find([...p.modules, "suppliers"])!;
    expect(q.auto?.fact).toBe("suppliers.reviewed");
    expect(q.link?.href).toBe("/suppliers");
  });

  it("Utrustning är inte med från början, och guidens fråga om den ställs bara när modulen är på", () => {
    const p = packOf("general");
    expect(p.modules).not.toContain("equipment");
    const find = (modules: string[]) => activeAreas(p.guide, modules).flatMap((x) => x.questions).find((x) => x.key === "kvalitet.utrustning");
    expect(find(p.modules)).toBeUndefined();
    const q = find([...p.modules, "equipment"])!;
    expect(q.auto?.fact).toBe("equipment.checked");
    expect(q.link?.href).toBe("/equipment");
  });

  it("Allmänt företag har alla sju områdena när paketets moduler är på", () => {
    const p = packOf("general");
    expect(activeAreas(p.guide, p.modules).map((a) => a.slug)).toEqual(["ansvar", "arbetsmiljo", "risker", "brandskydd", "kvalitet", "dokument", "appen"]);
  });
});
describe("paketet Kök", () => {
  const p = packOf("kitchen");
  const known = new Set(MODULES.flatMap((m) => m.evidence ?? []));

  it("står som andra val när ett företag läggs upp, och börjar med egenkontrollens moduler", () => {
    expect(PACKS.map((x) => x.key)).toEqual(["general", "kitchen", "documents"]);
    expect(p.name.sv).toBe("Kök");
    expect(p.modules).toEqual(["reports", "checks", "logs", "deliveries", "allergens", "risks", "workenv", "fire", "crisis", "competence", "suppliers", "compliance", "documents", "year"]);
  });

  it("guiden har sex områden med 32 egna frågor, och appen besvarar det den ser", () => {
    // Frågan om allergener leder till allergenlistan, och besvaras av appen när listan är kontrollerad.
    expect(activeAreas(p.guide, p.modules).flatMap((a) => a.questions).find((q) => q.key === "kok-egen.allergener")!.link?.href).toBe("/allergens");
    const areas = activeAreas(p.guide, p.modules);
    expect(areas.map((a) => [a.slug, a.questions.length])).toEqual([["ansvar", 6], ["egenkontroll", 11], ["arbetsmiljo", 9], ["brandskydd", 6], ["dokument", 5], ["appen", 4]]);
    const own = areas.slice(0, 4).flatMap((a) => a.questions);
    expect(own.every((q) => q.key.startsWith("kok-"))).toBe(true);
    const auto = Object.fromEntries(own.filter((q) => q.auto).map((q) => [q.key, q.auto!.fact]));
    expect(auto).toEqual({
      "kok-ansvar.uppgiftsfordelning": "workenv.tasks", "kok-ansvar.skyddsombud": "workenv.rep", "kok-ansvar.brand": "fire.responsibility", "kok-egen.temperatur": "logs.any", "kok-egen.mottagning": "deliveries.checked", "kok-egen.allergener": "allergens.reviewed",
      "kok-miljo.riskbedomning": "risks.done", "kok-miljo.hot": "crisis.adopted", "kok-miljo.policy": "workenv.policy", "kok-miljo.introduktion": "competence.intro", "kok-miljo.uppfoljning": "workenv.review", "kok-brand.utbildning": "fire.practice",
    });
    // Frågan om temperaturer leder till Loggar, och utan modulen ställs den ändå, men utan länken.
    const temp = (modules: string[]) => activeAreas(p.guide, modules).flatMap((a) => a.questions).find((q) => q.key === "kok-egen.temperatur")!;
    expect(temp(p.modules).link?.href).toBe("/logs");
    expect(temp(["reports"]).link).toBeUndefined();
    // Checklistan som guiden länkar till finns bland förslagen.
    expect(own.find((q) => q.key === "kok-brand.kontroll")!.link?.href).toBe("/checks/new?template=brandskydd");
    expect(p.content.checks!.templates.some((x) => x.key === "brandskydd")).toBe(true);
  });

  it("loggarna har kyl, frys och varmhållning med Livsmedelsverkets riktvärden som regler", () => {
    const kinds = p.content.logs!.kinds;
    expect(kinds.map((k) => [k.key, k.measure, k.min ?? null, k.max ?? null, k.strict ?? false, k.every ?? null])).toEqual([
      ["kyl", "°C", null, 8, true, "daily"], ["frys", "°C", null, -18, true, "daily"], ["varmhallning", "°C", 60, null, true, "daily"], ["temperatur", "°C", null, null, false, null],
    ]);
    // Vad man gjorde med maten, per sort.
    expect(kinds[0]!.handled!.map((h) => h.sv)).toEqual(["Flyttade maten till en annan kyl", "Slängde maten", "Kontrollerade maten: den är okej", "Mäter igen snart"]);
    expect(kinds[2]!.handled!.map((h) => h.sv)).toContain("Värmde upp maten igen");
  });

  it("krisplanen har sju rutiner för ett kök, och guidens fråga om hot och våld leder dit", () => {
    const c = p.content.crisis!;
    expect(c.routines.map((r) => [r.key, r.steps.length])).toEqual([["brand", 7], ["allergi", 5], ["matforgiftning", 6], ["hot-ran", 6], ["strom", 6], ["vatten", 4], ["aterkallelse", 5]]);
    expect(c.routines[0]!.steps[3]!.sv).toContain("Aldrig vatten på het olja");
    // Inga uppgifter om gäster: varken i rutinerna eller i telefonlistan.
    expect(c.privacy.sv).toBe("Spara inga nummer till gäster här.");
    expect(c.routines[1]!.steps.at(-1)!.sv).toContain("Inga namn på gästen");
    const q = (modules: string[]) => activeAreas(p.guide, modules).flatMap((a) => a.questions).find((x) => x.key === "kok-miljo.hot")!;
    expect(q(p.modules).link?.href).toBe("/crisis");
    expect(q(["reports"]).link).toBeUndefined();
  });

  it("leveranserna: kylvaror högst 8 °C och frysvaror högst −15 °C vid leveransen, och två frågor", () => {
    const d = p.content.deliveries!;
    // Frysvaror ska hålla −18 °C, men en kortvarig höjning till −15 °C godtas vid transport (LIVSFS 2006:12, 5 §).
    expect(d.readings.map((r) => [r.key, r.measure, r.min ?? null, r.max ?? null])).toEqual([["kyl", "°C", null, 8], ["frys", "°C", null, -15]]);
    expect(d.readings[1]!.help!.sv).toContain("−18 °C");
    expect(d.checks.map((c) => c.key)).toEqual(["forpackning", "datum"]);
    // Frågan i guiden leder till Leveranser, och utan modulen ställs den ändå, men utan länken.
    const q = (modules: string[]) => activeAreas(p.guide, modules).flatMap((a) => a.questions).find((x) => x.key === "kok-egen.mottagning")!;
    expect(q(p.modules).link?.href).toBe("/deliveries");
    expect(q(["reports"]).link).toBeUndefined();
  });

  it("checklistorna: öppna, stänga och städning varje dag, och rengöringsschemat per vecka och månad", () => {
    expect(p.content.checks!.templates.map((x) => [x.key, x.interval, x.items.length])).toEqual([
      ["oppna", "d1", 5], ["stanga", "d1", 6], ["stadning-dag", "d1", 6], ["stadning-vecka", "w1", 6], ["stadning-manad", "m1", 4], ["brandskydd", "m1", 8], ["skyddsrond", "m6", 12],
    ]);
  });

  it("riskbedömningen har 43 frågor i sex områden, med egna nycklar", () => {
    const areas = p.content.risks!.areas;
    expect(areas.map((a) => [a.slug, a.questions.length])).toEqual([["koket", 10], ["kemikalier", 6], ["lyft", 5], ["arbetet", 9], ["gaster", 5], ["lokalerna", 8]]);
    const keys = areas.flatMap((a) => a.questions.map((q) => q.key));
    expect(keys.every((k) => k.startsWith("kok-"))).toBe(true);
    const general = new Set(packOf("general").content.risks!.areas.flatMap((a) => a.questions.map((q) => q.key)));
    expect(keys.filter((k) => general.has(k))).toEqual([]);
  });

  it("kravlistan för livsmedelskontrollen har 17 krav, och pekar bara på underlag som finns", () => {
    const list = p.content.compliance!.lists[0]!;
    const reqs = list.groups.flatMap((g) => g.items);
    expect([list.key, list.optional ?? false, reqs.length]).toEqual(["livsmedel", false, 17]);
    expect(reqs.every((r) => r.key.startsWith("livsmedel."))).toBe(true);
    expect(Object.fromEntries(reqs.filter((r) => r.evidence?.length).map((r) => [r.key, r.evidence]))).toEqual({
      "livsmedel.dokumentation": ["documents.register"], "livsmedel.rengoring": ["checks.done"], "livsmedel.mottagning": ["deliveries.checked"], "livsmedel.temperatur": ["logs.kept"], "livsmedel.allergener": ["allergens.list"],
      "livsmedel.utbildning": ["competence.records"], "livsmedel.avvikelser": ["reports.handling", "compliance.plan"],
    });
    for (const r of reqs) for (const e of r.evidence ?? []) expect(known.has(e), e).toBe(true);
    // Temperaturkravet står där Livsmedelsverket säger att det står.
    expect(reqs.find((r) => r.key === "livsmedel.temperatur")!.ref).toBe("Bil. II kap. IX p. 5");
  });

  it("kompetenserna som finns i flera paket är samma, och köket har sina egna", () => {
    const skills = p.content.competence!.skills;
    expect(skills.map((s) => [s.key, s.months])).toEqual([["livsmedelshygien", null], ["brandskydd", 36], ["hlr", 12], ["allergener", null], ["alkoholservering", null]]);
    expect(p.content.competence!.intro.filter((x) => x.key.startsWith("kok-"))).toHaveLength(3);
  });
});

