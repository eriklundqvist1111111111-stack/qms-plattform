import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { actionSource, availableModules, enabledModules, isModuleOn, linkStatus, moduleMenu, registryProblems, toggled, type ModuleDef } from "../modules";
import { MODULES } from "../../modules/registry";

const mod = (key: string, extra: Partial<ModuleDef> = {}): ModuleDef => ({
  key,
  name: { sv: `${key} sv`, en: `${key} en` },
  short: { sv: "Kort", en: "Short" },
  menu: { label: { sv: key, en: key }, icon: "blocks" },
  ...extra,
});
const docs = mod("docs");
const deviations = mod("deviations", { links: [{ with: "suppliers", text: { sv: "Fältet Leverantör visas.", en: "The Supplier field shows." } }] });
const suppliers = mod("suppliers");
const demo = mod("demo-only", { demoOnly: true });
const all = [docs, deviations, suppliers, demo];
const company = (modules: string[], isDemo = false) => ({ modules, isDemo });

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe("moduler", () => {
  it("bara påslagna moduler finns i menyn, i registrets ordning", () => {
    expect(moduleMenu(all, company(["suppliers", "docs"]), "sv")).toEqual([
      { href: "/docs", label: "docs", icon: "blocks" },
      { href: "/suppliers", label: "suppliers", icon: "blocks" },
    ]);
    expect(moduleMenu(all, company([]), "sv")).toEqual([]);
  });

  it("en modul som bara finns i demon syns inte för ett riktigt företag, även om nyckeln är sparad", () => {
    expect(availableModules(all, company([])).map((m) => m.key)).toEqual(["docs", "deviations", "suppliers"]);
    expect(isModuleOn(all, company(["demo-only"]), "demo-only")).toBe(false);
    expect(isModuleOn(all, company(["demo-only"], true), "demo-only")).toBe(true);
  });

  it("en okänd nyckel i databasen räknas inte", () => {
    expect(enabledModules(all, company(["gone", "docs"])).map((m) => m.key)).toEqual(["docs"]);
  });

  it("slår på och av, och sparar bara kända nycklar", () => {
    expect(toggled(all, company(["suppliers", "gone"]), "docs", true)).toEqual(["docs", "suppliers"]);
    expect(toggled(all, company(["docs", "suppliers"]), "docs", false)).toEqual(["suppliers"]);
    expect(toggled(all, company([]), "gone", true)).toBeNull();
    expect(toggled(all, company([]), "demo-only", true)).toBeNull();
  });

  it("en koppling gäller bara när båda modulerna är på", () => {
    expect(linkStatus(all, company(["deviations"]), deviations, "sv")).toEqual([{ text: "Fältet Leverantör visas.", on: false, other: "suppliers sv" }]);
    expect(linkStatus(all, company(["deviations", "suppliers"]), deviations, "en")).toEqual([{ text: "The Supplier field shows.", on: true, other: "suppliers en" }]);
  });

  it("en åtgärd visar modulen den kom ifrån, utan länk när modulen är avstängd", () => {
    expect(actionSource(all, company(["docs"]), "manual", "sv")).toBeNull();
    expect(actionSource(all, company(["docs"]), "docs", "sv")).toEqual({ label: "docs sv", href: "/docs" });
    expect(actionSource(all, company([]), "docs", "sv")).toEqual({ label: "docs sv", href: null });
    expect(actionSource(all, company([]), "gone", "sv")).toEqual({ label: "gone", href: null });
  });

  it("hittar fel i ett register", () => {
    expect(registryProblems(all)).toEqual([]);
    expect(registryProblems([docs, docs])).toHaveLength(1);
    expect(registryProblems([mod("settings")])).toHaveLength(1);
    expect(registryProblems([mod("Bad Key")])).toHaveLength(1);
    expect(registryProblems([mod("a1", { links: [{ with: "missing", text: { sv: "x", en: "x" } }] })])).toHaveLength(1);
    expect(registryProblems([mod("a1", { short: { sv: "Kort", en: " " } })])).toHaveLength(1);
  });
});

describe("registret", () => {
  it("är i ordning", () => {
    expect(registryProblems(MODULES)).toEqual([]);
  });

  it("varje sida i en modul kontrollerar att modulen är påslagen", () => {
    const app = join(process.cwd(), "src/app/(app)");
    for (const m of MODULES) {
      const dir = join(app, `(${m.key})`, m.key);
      const pages = files(dir).filter((f) => /\/(page|route)\.tsx?$/.test(f));
      expect(pages.length, `${m.key} har inga sidor i ${dir}`).toBeGreaterThan(0);
      for (const f of [...pages, ...files(dir).filter((x) => /actions\.ts$/.test(x))]) {
        expect(readFileSync(f, "utf8"), f).toContain(`requireModule("${m.key}"`);
      }
    }
  });

  it("varje modulmapp bland sidorna hör till en modul i registret", () => {
    const app = join(process.cwd(), "src/app/(app)");
    const groups = readdirSync(app).filter((d) => /^\(.+\)$/.test(d)).map((d) => d.slice(1, -1));
    expect(groups.sort()).toEqual(MODULES.map((m) => m.key).sort());
  });

  it("grunden importerar aldrig från en modul", () => {
    const core = join(process.cwd(), "src/core");
    for (const f of files(core).filter((x) => !x.includes("__tests__"))) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/from "(@\/modules|\.\.\/modules|\.\.\/\.\.\/modules)/);
    }
  });
});
