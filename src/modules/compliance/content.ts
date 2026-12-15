/**
 * Kravlistorna (docs/revision.md): en lag eller standard som en lista med krav, skrivna med egna ord. Ett
 * branschpaket kan lägga till egna listor. Har paketet inga används modulens egna (`defaults.ts`).
 */
import type { Text } from "@/core/modules";

/**
 * Ett krav. `ref` är var det står (t.ex. "7 §"), `text` vad som krävs, `help` vad en revisor brukar vilja
 * se, och `evidence` nycklarna till underlaget som modulerna kan visa (`evidence` i module.ts).
 */
export type Requirement = { key: string; ref: string; text: Text; help?: Text; evidence?: string[] };
export type RequirementGroup = { title: Text; items: Requirement[] };
/**
 * `source` är lagen eller standarden med sin källa, som den står i utskriften. En lista med `optional` är
 * inte med från början: företaget väljer den (en standard man arbetar mot, till skillnad från en lag).
 */
export type RequirementList = { key: string; name: Text; short: Text; source: Text; optional?: boolean; groups: RequirementGroup[] };

/**
 * En punkt på dagordningen i ledningens genomgång. `help` är vad ni går igenom, och `evidence` nycklarna
 * till siffrorna som modulerna kan visa (samma underlag som i kravlistorna). `show` är det modulen visar
 * själv: besluten från förra genomgången, eller läget i kravlistorna.
 */
export type AgendaPoint = { key: string; title: Text; help: Text; evidence?: string[]; show?: "previous" | "lists" };

/** `review` är dagordningen i ledningens genomgång. Har paketet ingen används modulens egen. */
export type ComplianceContent = { lists: RequirementList[]; review?: AgendaPoint[] };

export function requirements(list: RequirementList): Requirement[] {
  return list.groups.flatMap((g) => g.items);
}

/**
 * Fel i innehållet (tom lista = i ordning). `known` är underlaget som modulerna har: ett krav får bara peka
 * på underlag som finns. Körs av paketens test och av modulens eget.
 */
export function contentProblems(c: ComplianceContent, known?: Set<string>): string[] {
  const out: string[] = [];
  const both = (t: Text) => t.sv.trim() !== "" && t.en.trim() !== "";
  const lists = new Set<string>();
  for (const l of c.lists) {
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(l.key) || lists.has(l.key)) out.push(`compliance: listans nyckel går inte att använda eller finns två gånger (${l.key}).`);
    lists.add(l.key);
    if (!both(l.name) || !both(l.short) || !both(l.source)) out.push(`compliance: listan ${l.key} saknar en text på ett språk.`);
    if (requirements(l).length === 0) out.push(`compliance: listan ${l.key} har inga krav.`);
    const seen = new Set<string>();
    for (const g of l.groups) {
      if (!both(g.title)) out.push(`compliance: en rubrik i listan ${l.key} saknar text på ett språk.`);
      for (const r of g.items) {
        // Kravets nyckel börjar med listans, så att den är unik även mellan listor.
        if (!new RegExp(`^${l.key}\\.[a-z][a-z0-9-]{1,40}$`).test(r.key) || seen.has(r.key)) out.push(`compliance: kravets nyckel går inte att använda eller finns två gånger (${r.key}).`);
        seen.add(r.key);
        if (!r.ref.trim() || !both(r.text) || (r.help && !both(r.help))) out.push(`compliance: kravet ${r.key} saknar var det står, eller en text på ett språk.`);
        for (const e of r.evidence ?? []) if (known && !known.has(e)) out.push(`compliance: kravet ${r.key} pekar på underlag som ingen modul har (${e}).`);
      }
    }
  }
  const points = new Set<string>();
  for (const a of c.review ?? []) {
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(a.key) || points.has(a.key)) out.push(`compliance: dagordningens nyckel går inte att använda eller finns två gånger (${a.key}).`);
    points.add(a.key);
    if (!both(a.title) || !both(a.help)) out.push(`compliance: punkten ${a.key} på dagordningen saknar en text på ett språk.`);
    for (const e of a.evidence ?? []) if (known && !known.has(e)) out.push(`compliance: punkten ${a.key} pekar på underlag som ingen modul har (${e}).`);
  }
  if (c.review && c.review.length === 0) out.push("compliance: dagordningen är tom.");
  return out;
}
