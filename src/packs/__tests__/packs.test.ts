import { describe, expect, it } from "vitest";
import { activeAreas } from "@/core/guide";
import { CORE_FACTS } from "@/core/guide-store";
import { findPack, packProblems } from "@/core/packs";
import { contentProblems as checks } from "@/modules/checks/content";
import { contentProblems as documents } from "@/modules/documents/content";
import { HOOKS } from "@/modules/hook-registry";
import { MODULES } from "@/modules/registry";
import { contentProblems as year } from "@/modules/year/content";
import { PACKS, packOf } from "../registry";

describe("branschpaketen", () => {
  it("varje paket är i ordning: nycklar, texter på båda språken, moduler och guidens frågor", () => {
    expect(packProblems(PACKS, MODULES, CORE_FACTS)).toEqual([]);
  });

  it("modulernas delar av paketen går att använda", () => {
    for (const p of PACKS) {
      const c = p.content;
      expect([...(c.documents ? documents(c.documents) : []), ...(c.year ? year(c.year) : []), ...(c.checks ? checks(c.checks) : [])], p.key).toEqual([]);
    }
  });

  it("varje uppgift som en modul säger sig kunna se har en krok som svarar", () => {
    for (const m of MODULES) if (m.facts?.length) expect(HOOKS[m.key]?.facts, m.key).toBeTypeOf("function");
  });

  it("en fråga som finns i flera paket är samma fråga", () => {
    const seen = new Map<string, unknown>();
    for (const p of PACKS) {
      for (const q of p.guide.flatMap((a) => a.questions)) {
        if (seen.has(q.key)) expect(seen.get(q.key), q.key).toBe(q);
        seen.set(q.key, q);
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

  it("Allmänt företag har alla sju områdena när paketets moduler är på", () => {
    const p = packOf("general");
    expect(activeAreas(p.guide, p.modules).map((a) => a.slug)).toEqual(["ansvar", "arbetsmiljo", "risker", "brandskydd", "kvalitet", "dokument", "appen"]);
  });
});
