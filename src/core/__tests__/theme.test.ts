import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contrast, DEFAULT_ROLES, mix, normalizeHex, onColor, PRESETS, SHAPE_CONTRAST, TEXT_CONTRAST, themeOf, themeProblems, themeRoles, themeStyle } from "../theme";

const LIGHT_GROUNDS = ["#f3f3ef", "#ffffff", "#f8f8f5"];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe("kundens färger", () => {
  it("läser bara färger skrivna som #rrggbb", () => {
    expect(normalizeHex(" #FBB045 ")).toBe("#fbb045");
    for (const bad of ["fbb045", "#fb0", "red", "#gggggg", "#fbb0455", "", null, 12, "#fbb045; background: url(x)"]) expect(normalizeHex(bad), String(bad)).toBeNull();
  });

  it("räknar kontrast som WCAG", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#777777")).toBe(1);
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
  });

  it("väljer mörk text på ljus färg och vit text på mörk", () => {
    expect(onColor("#c8f031")).toBe("#121316");
    expect(onColor("#02686b")).toBe("#ffffff");
  });

  it("all text går att läsa i varje färdigt förslag", () => {
    for (const p of PRESETS) {
      if (!p.colors) continue;
      expect(themeProblems(p.colors), p.key).toEqual([]);
      const r = themeRoles(p.colors);
      expect(contrast(r["on-brand"], r.brand), `${p.key}: text på knappen`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
      expect(contrast(r["on-brand"], r["brand-pressed"]), `${p.key}: text på tryckt knapp`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
      expect(contrast(r["on-nav"], r.nav), `${p.key}: text i menyn`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
      expect(contrast(r["on-nav"], r["nav-raised"]), `${p.key}: text i menyn när pekaren är över`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
      expect(contrast(r["nav-muted"], r.nav), `${p.key}: dämpad text i menyn`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
      expect(contrast(r.brand, r.nav), `${p.key}: valt menyval mot menyn`).toBeGreaterThanOrEqual(SHAPE_CONTRAST);
      for (const ground of LIGHT_GROUNDS) expect(contrast(r["brand-text"], ground), `${p.key}: länk på ${ground}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    }
  });

  it("standarden Linje klarar samma krav", () => {
    const r = DEFAULT_ROLES;
    expect(contrast(r["on-brand"], r.brand)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(contrast(r["on-nav"], r.nav)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(contrast(r["nav-muted"], r.nav)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    for (const ground of LIGHT_GROUNDS) expect(contrast(r["brand-text"], ground)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });

  it("vilka två färger som helst som godkänns ger läsbar text", () => {
    // Ett rutnät av färger: allt som inte stoppas av kontrollen ska gå att läsa.
    const steps = ["00", "33", "66", "99", "cc", "ff"];
    const colors = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));
    let accepted = 0;
    for (const brand of colors) {
      for (const nav of ["#121316", "#02686b", "#e3f2ea", "#ffffff", "#7a1f3d", "#ffd23f"]) {
        if (themeProblems({ brand, nav }).length) continue;
        accepted++;
        const r = themeRoles({ brand, nav });
        expect(contrast(r["on-brand"], r.brand), `${brand} ${nav}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
        expect(contrast(r["on-nav"], r.nav), `${brand} ${nav}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
        expect(contrast(r["nav-muted"], r.nav), `${brand} ${nav}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
        expect(contrast(r["brand-text"], "#f3f3ef"), `${brand} ${nav}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
      }
    }
    expect(accepted).toBeGreaterThan(300);
  });

  it("stoppar färger som inte går att använda", () => {
    expect(themeProblems({ brand: "grön", nav: "#121316" })).toEqual(["invalid"]);
    // Menyvalet syns inte mot en meny i nästan samma färg.
    expect(themeProblems({ brand: "#2e7d5b", nav: "#1d5640" })).toEqual(["too-similar"]);
    expect(themeProblems({ brand: "#c8f031", nav: "#121316" })).toEqual([]);
    expect(themeOf("#2e7d5b", "#1d5640")).toBeNull();
    expect(themeOf(null, null)).toBeNull();
    expect(themeOf("#FBB045", "#02686B")).toEqual({ brand: "#fbb045", nav: "#02686b" });
  });

  it("sätter rollerna som CSS-variabler, och inget alls för standarden", () => {
    expect(themeStyle(null)).toEqual({});
    const style = themeStyle({ brand: "#fbb045", nav: "#02686b" });
    expect(Object.keys(style).sort()).toEqual(Object.keys(DEFAULT_ROLES).map((r) => `--color-${r}`).sort());
    expect(style["--color-brand"]).toBe("#fbb045");
    expect(style["--color-on-brand"]).toBe("#121316");
    // Orange går inte att läsa som länk på ljus botten: då används menyns petrol.
    expect(style["--color-brand-text"]).toBe("#02686b");
  });
});

describe("färgerna i koden", () => {
  it("standarden i globals.css är samma som i theme.ts", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    for (const [role, value] of Object.entries(DEFAULT_ROLES)) expect(css, role).toContain(`--color-${role}: ${value};`);
  });

  it("sidorna skriver aldrig en färgkod, bara roller", () => {
    for (const dir of ["src/app", "src/components", "src/modules"]) {
      for (const f of files(join(process.cwd(), dir)).filter((x) => /\.tsx?$/.test(x))) {
        expect(readFileSync(f, "utf8"), f).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
      }
    }
  });
});
