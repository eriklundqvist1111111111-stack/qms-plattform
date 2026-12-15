/** Riskbedömningens frågor för företaget: modulens del av branschpaketet. Utan paket finns bara egna risker. */
import { packOf, PACKS } from "@/packs/registry";
import type { RiskArea, RiskQuestion } from "./content";

export function riskAreas(pack: string): RiskArea[] {
  return packOf(pack).content.risks?.areas ?? [];
}

/** En fråga i vilket paket som helst, för ändringsloggen (en nyckel betyder samma fråga i alla paket). */
export function anyRiskQuestion(key: string): RiskQuestion | undefined {
  for (const p of PACKS) {
    for (const a of p.content.risks?.areas ?? []) {
      const q = a.questions.find((x) => x.key === key);
      if (q) return q;
    }
  }
  return undefined;
}
