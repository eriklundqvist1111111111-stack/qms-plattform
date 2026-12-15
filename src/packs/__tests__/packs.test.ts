import { describe, expect, it } from "vitest";
import { activeAreas } from "@/core/guide";
import { CORE_FACTS } from "@/core/guide-store";
import { findPack, packProblems } from "@/core/packs";
import { contentProblems as checks } from "@/modules/checks/content";
import { contentProblems as documents } from "@/modules/documents/content";
import { contentProblems as competence } from "@/modules/competence/content";
import { contentProblems as compliance } from "@/modules/compliance/content";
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
      expect([...(c.documents ? documents(c.documents) : []), ...(c.year ? year(c.year) : []), ...(c.checks ? checks(c.checks) : []), ...(c.risks ? risks(c.risks) : []), ...(c.workenv ? workenv(c.workenv) : []), ...(c.fire ? fire(c.fire) : []), ...(c.competence ? competence(c.competence) : []), ...(c.suppliers ? suppliers(c.suppliers) : []), ...(c.equipment ? equipment(c.equipment) : []), ...(c.logs ? logs(c.logs) : []), ...(c.compliance ? compliance(c.compliance, new Set(MODULES.flatMap((m) => m.evidence ?? []))) : [])], p.key).toEqual([]);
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
