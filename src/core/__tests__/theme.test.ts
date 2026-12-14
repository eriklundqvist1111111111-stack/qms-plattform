import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contrast, DEFAULT_COLORS, DEFAULT_ROLES, FONTS, mix, normalizeHex, PRESETS, SHAPE_CONTRAST, TEXT_CONTRAST, themeOf, themeProblems, themeRoles, themeStyle, type ThemeRoles } from "../theme";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

/** Allt som ska gå att läsa med en uppsättning roller. */
function expectReadable(r: ThemeRoles, name: string) {
  const light = ["#ffffff", r.surface, r["surface-2"], r["brand-soft"]];
  for (const bg of [r.brand, r["brand-deep"], r["grad-1"], r["grad-2"], r["grad-3"]]) expect(contrast(r["on-brand"], bg), `${name}: vit text på ${bg}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  // Den ljusa texten i rubrikfältet (brand-soft) står på toningen.
  for (const bg of [r["grad-1"], r["grad-2"], r["grad-3"]]) expect(contrast(r["brand-soft"], bg), `${name}: ljus text på toningen ${bg}`).toBeGreaterThanOrEqual(SHAPE_CONTRAST);
  for (const bg of light) {
    expect(contrast(r.ink, bg), `${name}: text på ${bg}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(contrast(r.muted, bg), `${name}: dämpad text på ${bg}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(contrast(r["brand-text"], bg), `${name}: länk på ${bg}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(contrast(r["brand-deep"], bg), `${name}: mörk huvudfärg på ${bg}`).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(contrast(r.control, bg), `${name}: fältens kant på ${bg}`).toBeGreaterThanOrEqual(SHAPE_CONTRAST);
  }
}

describe("kundens utseende", () => {
  it("läser bara färger skrivna som #rrggbb", () => {
    expect(normalizeHex(" #FBB045 ")).toBe("#fbb045");
    for (const bad of ["fbb045", "#fb0", "red", "#gggggg", "#fbb0455", "", null, 12, "#fbb045; background: url(x)"]) expect(normalizeHex(bad), String(bad)).toBeNull();
  });

  it("räknar kontrast som WCAG", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#777777")).toBe(1);
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
  });

  it("standarden går att läsa", () => {
    expectReadable(DEFAULT_ROLES, "standard");
    expect(themeProblems(DEFAULT_COLORS)).toEqual([]);
  });

  it("varje färdigt förslag går att läsa", () => {
    expect(PRESETS[0]!.colors).toBeNull();
    for (const p of PRESETS) {
      if (!p.colors) continue;
      expect(themeProblems(p.colors), p.key).toEqual([]);
      expectReadable(themeRoles(p.colors), p.key);
    }
  });

  it("vilka färger som helst som godkänns ger läsbar text", () => {
    // Ett rutnät av färger: allt som inte stoppas av kontrollen ska gå att läsa.
    const steps = ["00", "33", "66", "99", "cc", "ff"];
    const colors = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));
    let accepted = 0;
    for (const brand of colors) {
      const t = { brand, from: brand, to: brand, accent: "#f2a65a", font: "space" as const };
      if (themeProblems(t).length) continue;
      accepted++;
      expectReadable(themeRoles(t), brand);
    }
    expect(accepted).toBeGreaterThan(60);
  });

  it("stoppar färger som vit text inte går att läsa på", () => {
    const ok = { brand: "#06777b", from: "#06777b", to: "#2e5f8f", accent: "#fbb045", font: "poppins" };
    expect(themeProblems(ok)).toEqual([]);
    expect(themeProblems({ ...ok, brand: "#ffd23f" })).toEqual(["brand-too-light"]);
    expect(themeProblems({ ...ok, from: "#c8f031", to: "#f2a65a" })).toEqual(["from-too-light", "to-too-light"]);
    // Accenten är bara dekor och får vara hur ljus som helst.
    expect(themeProblems({ ...ok, accent: "#ffffff" })).toEqual([]);
  });

  it("stoppar det som har fel form", () => {
    const ok = { brand: "#06777b", from: "#06777b", to: "#2e5f8f", accent: "#fbb045", font: "poppins" };
    for (const bad of [null, "lila", [], {}, { ...ok, brand: "grön" }, { ...ok, font: "Comic Sans" }, { ...ok, font: "toString" }, { brand: "#06777b" }]) {
      expect(themeProblems(bad), JSON.stringify(bad)).toEqual(["invalid"]);
      expect(themeOf(bad)).toBeNull();
    }
    expect(themeOf({ ...ok, brand: "#06777B", extra: "ignoreras" })).toEqual(ok);
    expect(themeOf({ ...ok, brand: "#ffd23f" })).toBeNull();
  });

  it("sätter rollerna och typsnittet som CSS-variabler, och inget alls för standarden", () => {
    expect(themeStyle(null)).toEqual({});
    const style = themeStyle({ brand: "#06777b", from: "#06777b", to: "#2e5f8f", accent: "#fbb045", font: "poppins" });
    expect(Object.keys(style).sort()).toEqual([...Object.keys(DEFAULT_ROLES).map((r) => `--color-${r}`), "--font-sans"].sort());
    expect(style["--color-brand"]).toBe("#06777b");
    expect(style["--color-grad-3"]).toBe("#2e5f8f");
    expect(style["--color-accent"]).toBe("#fbb045");
    expect(style["--color-on-brand"]).toBe("#ffffff");
    expect(style["--font-sans"]).toBe(FONTS.poppins.css);
  });

  it("de framräknade ytorna ligger nära designens värden för petrol", () => {
    // Designen angav de här värdena för hand; formeln ska hamna i närheten.
    const r = themeRoles({ brand: "#06777b", from: "#06777b", to: "#2e5f8f", accent: "#fbb045", font: "poppins" });
    const near = (a: string, b: string) => expect(contrast(a, b), `${a} mot ${b}`).toBeLessThan(1.12);
    near(r.surface, "#f6fafa");
    near(r["surface-2"], "#eaf2f2");
    near(r["brand-soft"], "#e0f3f3");
    near(r["brand-deep"], "#055a5d");
    near(r.ink, "#1b2a2b");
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
