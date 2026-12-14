import { describe, expect, it } from "vitest";
import { MESSAGES } from "../i18n";
import { placeLinks, registryProblems, type ModuleDef } from "../modules";
import { pickTodo, type OpenAction, type TodoItem } from "../overview";
import { newPlaceCode, PLACE_CODE, placeNameSchema } from "../places";

describe("platsernas QR-koder", () => {
  it("en kod är tolv slumpade tecken, utan dem som är lätta att blanda ihop", () => {
    const codes = Array.from({ length: 200 }, newPlaceCode);
    for (const c of codes) {
      expect(c).toMatch(PLACE_CODE);
      expect(c).not.toMatch(/[lo01]/);
    }
    expect(new Set(codes).size).toBe(200);
    expect(PLACE_CODE.test("verkstaden")).toBe(false);
    expect(PLACE_CODE.test("../../etc/x")).toBe(false);
  });

  it("platsens namn får inte vara tomt eller för långt", () => {
    expect(placeNameSchema.parse("  Lagret ")).toBe("Lagret");
    expect(placeNameSchema.safeParse(" ").success).toBe(false);
    expect(placeNameSchema.safeParse("x".repeat(81)).success).toBe(false);
  });

  it("QR-koden leder till det de påslagna modulerna har på platsen", () => {
    const text = (sv: string) => ({ sv, en: sv });
    const mod = (key: string, place?: ModuleDef["place"]): ModuleDef => ({ key, name: text(key), short: text(key), menu: { label: text(key), icon: "alert" }, place });
    const all = [mod("reports", { path: "/r", label: text("Rapportera"), sign: text("Har något hänt?") }), mod("documents"), mod("checks", { path: "/c", label: text("Gör kontrollen"), sign: text("Dags för kontroll?") })];
    expect(placeLinks(all, { isDemo: false, modules: ["reports", "documents"] }, "abc", "sv")).toEqual([{ key: "reports", href: "/r/abc", label: "Rapportera", sign: "Har något hänt?" }]);
    expect(placeLinks(all, { isDemo: false, modules: ["checks", "reports"] }, "abc", "sv").map((l) => l.href)).toEqual(["/r/abc", "/c/abc"]);
    expect(placeLinks(all, { isDemo: false, modules: ["documents"] }, "abc", "sv")).toEqual([]);
    expect(registryProblems(all)).toEqual([]);
    expect(registryProblems([mod("reports", { path: "/r", label: text(" "), sign: text("x") })])).toHaveLength(1);
  });
});

describe("översikten med flera moduler", () => {
  const now = new Date("2026-12-14T10:00:00Z");
  const action = (id: string, days: number | null): OpenAction => ({ id, title: `Åtgärd ${id}`, why: null, priority: 2, dueDate: days === null ? null : new Date(now.getTime() + days * 86_400_000) });
  const item = (key: string, urgent: boolean): TodoItem => ({ key, title: key, text: "", href: `/${key}`, urgent });

  it("det som brådskar går först, oavsett varifrån det kommer", () => {
    const first = [item("nya-avvikelser", false), item("sena-dokument", true), item("sen-aktivitet", true)];
    const todo = pickTodo({ open: [action("1", -3), action("2", 5)], first, now, m: MESSAGES.sv.overview, lang: "sv" });
    // Den försenade åtgärden trängs inte undan av något som inte brådskar.
    expect(todo.map((t) => t.key)).toEqual(["sena-dokument", "sen-aktivitet", "late-1"]);
    const calm = pickTodo({ open: [action("2", 5)], first: [item("nya-avvikelser", false)], now, m: MESSAGES.sv.overview, lang: "sv" });
    expect(calm.map((t) => t.key)).toEqual(["nya-avvikelser", "2"]);
  });
});
