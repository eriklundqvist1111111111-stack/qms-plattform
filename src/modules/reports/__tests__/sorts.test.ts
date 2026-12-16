import { describe, expect, it } from "vitest";
import { PACKS } from "@/packs/registry";
import { BUILT_IN_KINDS, contentProblems, type ReportsContent } from "../content";
import { reportSorts, sortByKey } from "../content-for";
import { messages } from "../messages";
import { avState, kindLabel, todoState } from "../rules";

const m = messages.sv;

describe("paketens sorter av rapporter", () => {
  it("går att använda, och en nyckel finns bara i ett paket", () => {
    const seen = new Set<string>();
    for (const p of PACKS) {
      const c = p.content.reports;
      if (!c) continue;
      expect(contentProblems(c), p.key).toEqual([]);
      for (const s of c.sorts) {
        expect(seen.has(s.key), s.key).toBe(false);
        seen.add(s.key);
      }
    }
    // Paket utan sorter har formuläret som det alltid har varit.
    expect([reportSorts("general"), reportSorts("kitchen")]).toEqual([[], []]);
  });

  it("förskolan har tre sorter: ett barns olycka har inga bilder och anmäls inte till Arbetsmiljöverket", () => {
    const sorts = reportSorts("preschool");
    expect(sorts.map((s) => [s.key, s.short.sv, s.photos, s.av, s.paper ?? false, s.todo.length])).toEqual([
      ["forskola-barnolycka", "Barnolycka", false, false, true, 3],
      ["forskola-personalolycka", "Personalolycka", true, true, false, 2],
      ["forskola-farligt", "Trasigt eller farligt", true, true, false, 1],
    ]);
    expect(sortByKey("forskola-barnolycka")!.hint.sv).toBe("Skriv inte barnets namn. Det fylls i med penna på utskriften.");
    expect(sortByKey("finns-inte")).toBeUndefined();
  });

  it("stoppar nycklar som krockar med de inbyggda sorterna, och tomma texter", () => {
    const t = (sv: string, en = sv) => ({ sv, en });
    const bad: ReportsContent = { sorts: [{ key: "complaint", label: t("Klagomål"), short: t("Klagomål"), hint: t("Rad", ""), photos: true, av: true, todo: [{ key: "a", label: t("Gjort") }] }] };
    expect(BUILT_IN_KINDS).toEqual(["deviation", "complaint"]);
    expect(contentProblems(bad)).toEqual([
      "reports: sortens nyckel går inte att använda eller finns två gånger (complaint).",
      "reports: sorten complaint saknar text på ett språk.",
      "reports: punktens nyckel går inte att använda eller finns två gånger (complaint: a).",
    ]);
  });
});

describe("sorten på ett ärende", () => {
  it("visas med paketets namn, och annars som en avvikelse", () => {
    expect(kindLabel("forskola-barnolycka", m, "Barnolycka")).toBe("Barnolycka");
    expect(kindLabel("en-sort-som-inte-finns-langre", m)).toBe("Avvikelse");
    expect(kindLabel("complaint", m, "Barnolycka")).toBe("Kundreklamation");
  });

  it("ett barns olycka bedöms inte för Arbetsmiljöverket, men en personalolycka gör det", () => {
    const r = { kind: "forskola-barnolycka", serious: null, avReportedAt: null };
    expect(avState(r, false)).toBe("none");
    expect(avState({ ...r, kind: "forskola-personalolycka" }, true)).toBe("unassessed");
    expect(avState({ ...r, kind: "deviation" })).toBe("unassessed");
  });

  it("Att göra är klart när alla punkter som finns är avbockade", () => {
    const todo = sortByKey("forskola-barnolycka")!.todo;
    expect(todoState(todo, [])).toEqual({ done: 0, total: 3, complete: false });
    expect(todoState(todo, ["vardnadshavare", "en-gammal-punkt"])).toEqual({ done: 1, total: 3, complete: false });
    expect(todoState(todo, ["vardnadshavare", "utskriven", "forsakring"])).toEqual({ done: 3, total: 3, complete: true });
    // Ett ärende utan sort har inget att göra, och går alltid att stänga.
    expect(todoState([], [])).toEqual({ done: 0, total: 0, complete: true });
  });
});
